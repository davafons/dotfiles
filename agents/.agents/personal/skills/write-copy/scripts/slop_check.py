import difflib, re, sys

# Rules: ~/.claude/skills/write-copy/references/voice.md.
# Usage: slop_check.py [--copy] [--lang es] [--final] [--extra patterns.txt] FILE...
#        slop_check.py [--copy] [--lang es] [--extra patterns.txt] --compare OLD NEW
# --copy: listings, descriptions and bios (stricter). --lang es: Spanish checks when the path doesn't say es.
# --extra adds project patterns, one per line as `tier: regex` (tiers: fail, case, copy, es, warn, style). Fail patterns set the exit code;
#   warn and style patterns only print.
# Three or more different warn patterns in one paragraph count as one fail (cluster). Style patterns (house style and mechanical
#   checks such as sentence length or spelling) never count toward a cluster. Spanish files add ALWAYS_ES, WARN_ES, STYLE_ES and,
#   with --copy, COPY_ES. STYLE_ES also holds formal-register Spanish (realizar, a través de, cuenta con), which is common in
#   human prose, so it prints but doesn't count toward a cluster either.
# In .yml and .yaml files, keys and whole-line comments aren't copy: keys are stripped (so `showcase:` passes) and comments skipped.
# --final: before hand-in, also fail on unfilled placeholders (【...】 outside a 年版 title, [needs ...], [your ...], TODO, {{...}}).
# --compare OLD NEW: after an edit, list numbers, amounts, URLs and quoted or backticked words that OLD has and NEW lost,
#   checker hits NEW added, and the change ratio (flagged above 0.30). Exit 1 if anything was lost or added.
BASE = re.compile(
    r"[\u2013\u2014\u201c\u201d\u2018\u2019]"
    r"|(?<=[A-Za-z0-9,)]) - (?=[A-Za-z0-9(])"
    r"|\bnot (just|only) [^.]{1,60}?(\bbut\b|[,;] it'?s\b)|\bit'?s not [^.,]{1,40}, it'?s\b"
    r"|\b(delve\w*|pivotal|tapestry|landscape|testament|underscor\w*|foster\w*|garner\w*"
    r"|interplay|intricate|crucial|vibrant|showcas\w*|utiliz(?:e|es|ed|ing|ation|ations)|leverag\w*|seamless\w*"
    r"|paradigm|bedrock|substrate|north star|flywheel|nexus|locus"
    r"|blazing-fast|groundbreaking|game-changing|cutting-edge|revolutionary|world-class|next-generation|robust"
    r"|serves as|stands as|boasts|in order to|due to the fact that|facilitat\w*|commenc\w*"
    r"|significantly|easily|experts (believe|say|agree)|industry reports|studies show|many teams find"
    r"|from startups to|in this (article|guide|post)|let'?s dive|i hope this helps|as we have seen|in conclusion"
    r"|in today'?s fast-paced|moreover|furthermore|additionally)\b",
    re.I,
)

ALWAYS = [
    # --- English: announcing importance (Graphite, Opus 5.5)
    r"\bthis matters\b|\bwhy (?:\w+ ){1,3}matters\b|\bmatters most\b|\bjust as important\b",
    r"\blooking ahead\b|\badds? another layer\b|\bwhat comes next\b",
    # --- contrast setups, long and short forms
    r"\brather than (?:simply|just|merely)\b|\b(?:is|are) more than (?:just )?an? \w+[,:;] (?:it|they)\b"
    r"|\bnot only about\b|\bless about [^.]{1,50}more about\b",
    r"\b(?:is|are)n'?t (?:just|only|merely|simply) (?:an?|about|the)\b|\bnot (?:merely|simply) [^.]{1,60}\bbut\b",
    r"\bno \w+(?: \w+)?[.,] no \w+(?: \w+)?[.,] (?:just|only)\b",        # "No sign-ups. No downloads. Just a link."
    # --- staged run-ups and closers
    r"\bhere'?s (?:the thing|what you need to know|the deal)\b"
    r"|\blet'?s (?:be honest|explore|break (?:it|this) down)\b|\breal talk\b|\bwithout further ado\b"
    r"|\blet that sink in\b|\bread that again\b|\bpicture this\b|\bimagine this\b"
    r"|(?:^|[.!?]\s+)the (?:result|best part|catch|kicker|twist|upshot)\?",
    r"\bat its core\b|\bthe real question is\b|\bwhat really matters\b|\bthe heart of the matter\b",
    # --- chatbot leftovers, fillers, stacked hedges
    r"\bi hope this helps\b|\bgreat question\b|\bcertainly!|\bof course!|\byou'?re absolutely right\b"
    r"|\bwould you like me to\b|\bfeel free to reach out\b",
    r"\bit'?s (?:worth noting|important to note|worth mentioning)\b|\bit goes without saying\b|\bneedless to say\b",
    r"\b(?:could|may|might) (?:potentially|arguably|possibly)\b",
    # --- trailing -ing clause
    r", (?:highlighting|underscoring|emphasizing|reflecting|symbolizing|showcasing|fostering|cultivating"
    r"|encompassing|ensuring|contributing to|solidifying|cementing)\b",
    # --- vocabulary and travel puffery
    r"\b(?:bolster\w*|meticulous\w*|deep dive|multifaceted"
    r"|nestled|in the heart of|breathtaking|renowned|diverse array|rich (?:history|heritage|culture|tradition))\b",
    r"\b(?:fascinating|captivating|remarkabl\w*|transformative|mind-blowing|jaw-dropping|game-changer"
    r"|paradigm shift|must-read|a new era|unleash\w*|supercharg\w*|empower\w*)\b",
    r"\bperhaps the most\b|\bthe most powerful\b",
    r"\bwhether you'?re an? \w+(?: \w+)? or an?\b",
    r"(?:^|[.!?]\s+)(?:overall|ultimately|in summary|to sum up|all in all),",
    r"\b(?:observers (?:say|note|have)|some critics|several publications|many (?:users|people) (?:say|find|agree))\b",
    r"(?<=\w) -- (?=\w)",
    # --- Japanese
    r"いかがでしたか|いかがでしたでしょうか|参考になれば幸い|お役に立てれば幸い|最後までお読みいただき|みてはいかがでしょうか",
    r"することができ|することが可能",
    r"と言えるでしょう|と言っても過言ではない",
    r"していきましょう|見ていきましょう",
    r"伴走|羅針盤|架け橋|車の両輪|ゲームチェンジャー|パラダイムシフト"
    r"|(?<!画像の)(?<!画面の)(?<!写真の)(?<!動画の)(?<!映像の)(?<!表示の)(?<!出力の)(?<!カメラの)(?<!画像)(?<!写真)(?<!動画)解像度(?:を上げ|が上が)"
    r"|シームレス|革新的|画期的|次世代の|魔法のように|可能性を解き放",
    r"ことが知られている|可能性を示唆|点に留意が必要|ことが明らかになっている",
    r"彼／彼女|彼/彼女",
    r"―",                                                          # the dash U+2015, single or doubled
    r"(?:ます|です|ください|ました|する|した|なる|った|例えば|たとえば|具体的には|以下の通り)[:：]\s*$",  # colon after a predicate before a list
    r"革命的|世界初|究極の|驚異的|奇跡的|潜在能力を引き出|民主化|スーパーチャージ|業界を再定義|未来を変え|新たな基準|フロンティアを開拓|根本的に変革",
    r"(?:方|人)も多いのでは(?:ないでしょうか|ないか)|(?:方|人)は多いはず|誰もが一度は|現代社会において|今日の(?:社会|世界)では"
    r"|近年[、,]?[^。]{0,25}注目を?(?:集め|され)|に(?:他|ほか)なりません",           # template empathy and trend openers
    r"ここで(?:重要|大切|大事|注目すべき)なのは|注目すべき(?:は|点は)|特筆すべき|(?:以下|次)の(?:\d|[一二三四五])つの(?:観点|ポイント|視点)から"
    r"|ここからが本題|改めて整理",                                  # announcing the structure
    # --- English, added 2026-11-29 from the GitHub skill survey
    r"\b(?:does|do|did|wo|ca)n'?t (?:just|only|merely|simply) [^.!?]{1,80}?[,.] (?:it|this|that|they|you|we)\b",
    r"\b(?:that|this)(?:'s| is) where [^.!?]{1,30}\bcomes? in\b",
    r"\bthe (?:answer|point|problem|secret|fix|goal|question|difference|issue) (?:is|was)n'?t [^.!?]{1,40}[.,] (?:it|this)(?:'s| is| was)\b",
    r"\b(?:but that'?s not all|and that'?s (?:just|only) the beginning|and it gets better|but wait,? there'?s more)\b",
    r"\b(?:sound familiar\?|we'?ve all been there|you might be wondering|you'?re not alone|if you'?re like most (?:people|of us))",
    r"\b(?:gone are the days|in a world where|imagine a world|it'?s no secret|now more than ever|more important than ever|in an era of"
    r"|ever-evolving|in the realm of|in an increasingly \w+ world)\b",
    r"\b(?:make no mistake|the uncomfortable truth|this begs the question|let me be clear|this raises an important question"
    r"|what if i told you|let me walk you through)\b",
    r"\b(?:the future (?:looks|is) bright|exciting times (?:lie )?ahead|only time will tell|the possibilities are endless"
    r"|the sky'?s the limit|a step in the right direction)\b",
    r"\b(?:i'?m|we'?re|we are|i am) (?:so |very |incredibly )?(?:thrilled|excited|delighted|proud|humbled) to (?:announce|share|introduce|launch|unveil)\b",
    r"\bas of my (?:last|latest) (?:update|training)\b|\bup to my last training\b|\bas an ai\b|\bas a language model\b"
    r"|\bhere(?:'s| is) (?:a|the) (?:revised|rewritten|updated|polished) (?:version|draft)\b|oaicite|contentReference"
    r"|utm_source=chatgpt|\bhope this (?:email |message )?finds you well\b",
    r"\[(?:your|insert|company|product|name|tbd|todo)\b[^\]]*\](?!\()|\{\{[^}]+\}\}|(?-i:\bTODO\b)|\blorem ipsum\b",  # placeholders
    r"\b(?:to the next level|next-level|level up|state-of-the-art|best-in-class|industry-leading|top-notch|unparalleled|unrivall?ed"
    r"|second to none|must-have|secret sauce|buckle up|game[- ]chang\w*|this changes everything)\b",
    r"\b(?:simple|easy),? yet (?:powerful|effective|elegant|robust|flexible)\b|\bpowerful,? yet (?:simple|easy|intuitive)\b",
    r"\band everything in between\b",
    r"\b(?:a stark reminder|unwavering commitment|indelible mark|plays? an? (?:key|vital|pivotal|significant|important|crucial) role"
    r"|pav(?:es?|ing) the way|bridges? the gap|mov(?:es?|ing) the needle|ahead of the curve|cannot be overstated|setting the stage for"
    r"|reflects a broader|(?:enduring|lasting) legacy|despite these challenges)\b",
    r"(?:^|[.!?]\s+)(?:the )?(?:kicker|catch|twist|upshot|best part|spoiler|plot twist)\s*:",                  # colon reveal
    r"^#{1,6}\s*(?:key takeaways|final thoughts|conclusion|wrapping up|in summary|closing thoughts|the bottom line)\s*$",
    r"\b(?:nobody|no one) (?:talks|is talking) about\b|\bwhat (?:nobody|no one) tells you\b"
    r"|\bwhat most people (?:get wrong|miss|don'?t realize)\b|\bthe part (?:everyone|most people) (?:misses|skips?|gets? wrong)\b",
    r"\b(?:this|our) (?:comprehensive|complete|ultimate|definitive|in-depth) (?:guide|overview|breakdown)\b|\beverything you need to know\b",
    r"\bwhile (?:specific )?details (?:are|remain) (?:limited|scarce)\b|\bbased on (?:the )?available information\b",
    r"\b(?:that|this) (?:distinction|difference|detail|part|point) matters\b|\bmatters more than (?:it sounds|you(?:'d)? think)\b"
    r"|\bthe key (?:point|takeaway|insight) (?:is|here)\b",
    r"(?:^|[.!?]\s+)(?:full stop|period)\.",
    r"\b(?:rest assured|spearhead\w*|in essence|embark\w*|paramount|aforementioned|synerg\w*|thought leader\w*|beacon"
    r"|navigat(?:e|es|ing) (?:the )?(?:complexities|challenges|world of|landscape))\b",
    r"\bit'?s (?:important|crucial|essential|vital) to (?:remember|understand|consider|keep in mind|recognize|note)\b",
    r"(?:^|[.!?]\s+)think about it[:.]|\bthis is huge\b",
    # --- English, added 2026-11-29 from the style-guide audit (research/audit-en-2026-11-29.md)
    r"(?<![\"'])\bwhom\b|\bwhom\b(?![\"'])",                          # E3 [D], every file; the word quoted on its own passes
    r"✓(?=\S)",                                                      # U18 [D]: one space after the checkmark
    r"\bplease (?:note|be (?:advised|aware))\b|\bkindly\b",          # E14
    r"(?:^|[.!?:]\s+|\b(?:just|then|and) )simply (?:add|share|send|enter|type|tap|click|open|create|pick|select|paste|scan|invite"
    r"|sign|log|connect|download|install|drag|choose|copy|split)\b|\bit'?s (?:that )?(?:easy|simple)[.!]|\bas easy as\b"
    r"|\bsuper (?:easy|simple)\b|\bquick and easy\b|\beasy as pie\b|\bin a snap\b",          # E15
    r"(?<![!\[])[!?]{2,}(?![\[(])|!\?|\?!",                           # E18: ?! and !!
    r"\b(?:oops|whoops|uh[- ]oh|yikes)\b|\ban (?:unexpected |unknown )?error (?:has )?occurred\b",  # E20
    r"\[(?:click here|here|this link|link|learn more|read more|more|this page|this)\]\(|\bclick here\b",  # E21
    r"\b(?:low-hanging fruit|win-win|no[- ]brainer|bang for (?:your|the) buck|think outside the box|hit the ground running"
    r"|get the ball rolling|all hands on deck|one-stop[- ]shop|best-in-breed|automagic\w*|rockstar|ninja|crushing it|killing it"
    r"|deliver(?:s|ing)? value|drive (?:growth|engagement|adoption)|actionable insights?)\b",   # E24
    # --- Japanese, added 2026-11-29 from the Japanese audit (research/audit-ja-2026-11-29.md)
    r"具体的に知りたいこと(?:は|が)ありますか|(?:教えて|共有して|お知らせ)(?:いただけ|くだされ)れば[、,]?(?:より)?(?:具体的|詳しく|詳細)"
    r"|お手伝いできることがあれば|他に(?:何か)?(?:ご質問|お手伝いできること)|(?:もしよければ|差し支えなければ)[、,]?(?:次|以下)(?:を|の点を)教えて",  # J19
    r"(?:と|ば|なら)失敗しません|これさえ押さえれば|これ(?:一つ|ひとつ|1つ)で(?:完結|すべて解決)",  # J21
]

ALWAYS_CASE_SENSITIVE = []                                         # projects add brand-name casing via --extra

ARTICLE = [                                                        # only without --copy (J10)
    r"(?:悩んで|困って|モヤモヤして)(?:い)?ませんか",
    r"について(?:解説|紹介|説明)(?:します|していきます)|ぜひ参考に",
]

ALWAYS_ES = [
    r"\ben el (?:acelerado )?mundo (?:actual|de hoy)\b|\ben un mundo (?:donde|en el que)\b|\ben la era digital\b",
    r"\b(?:es|resulta) (?:importante|fundamental|crucial|esencial|clave) (?:destacar|señalar|mencionar|tener en cuenta|recordar)\b"
    r"|\bvale la pena (?:destacar|señalar|mencionar)\b",           # "cabe destacar" is in COPY_ES: standard in press prose
    r"(?:^|[.!?]\s+)(?:en (?:resumen|conclusión|definitiva)|en última instancia),",
    r"\bno se trata de [^.]{1,60}se trata de\b|\bes más que (?:un|una) \w+[,:]"
    r"|\bno (?:es|son) (?:solo |sólo |simplemente |únicamente )?[^.,;:!?]{2,40}, (?:es|son) (?:un|una|el|la|lo|tu|una forma)\b"
    r"|(?:^|[.!?]\s+)no se trata (?:solo |sólo )?de [^.]{1,60}[,;.] (?:sino de|se trata de)\b",  # S6 knock-down; additive "no solo" is copy
    r"\bsin \w+(?: \w+)?[.,] sin \w+(?: \w+)?[.,] (?:solo|sólo)\b",   # "Sin registros. Sin descargas. Solo un enlace."
    r"\b(?:sumérgete|sumergirse|adéntrate|desbloquea\w*|potenciar|revolucionari\w*|transformador\w*|innovador\w*"
    r"|robust[oa]s?|vibrantes?|fascinantes?|cautivador\w*|apasionantes?|tapiz|ecosistema|sinergia\w*|holístic\w*"
    r"|disruptiv\w*|invaluable|sin fisuras)\b|al siguiente nivel",
    r"\b(?:olvídate de|di adiós a|dile adiós a|así de (?:fácil|sencillo|simple)|dolor(?:es)? de cabeza|en un solo lugar"
    r"|de (?:forma|manera) (?:rápida|sencilla|fácil|eficiente|eficaz))\b",
    r"\bpor ende\b",                                                # asimismo, en este sentido and the like are in COPY_ES
    r"¡por supuesto!|espero que (?:esto|este correo) te|¡(?:qué |muy )?buena pregunta!|¡excelente pregunta!"
    r"|\bespero que (?:esto |esta información )?te (?:sea|resulte|haya sido) útil\b|\bcomo (?:modelo de lenguaje|una ia)\b"
    r"|\baquí tienes (?:una|la) versión\b",                          # chatbot leftovers
    r"\bhacer sentido\b|\benfrentar (?:un|el|los) (?:desafío|reto)",
    r"\bescote\b|\bsplite\w*",                                      # S1 [D]
    r"\b(?:computadoras?|celular(?:es)?|departamentos?|platicar|checar|costos?|rentar|boletos?|ustedes|reportes?|mouse|remover"
    r"|autentifica\w*)\b",                                          # S2; the last four from Microsoft's es-ES guide
    r"^(?!.*https?://)[^¿\n]*[a-záéíóúñ]\?",                        # missing opening ¿ (slop-ok for a quoted English title)
    # --- Spain Spanish, added 2026-11-29 from the Spanish audit (research/audit-es-2026-11-29.md)
    r"(?:^|[.!?]\s+)¿(?:y )?(?:el|la|lo) (?:resultado|clave|truco|secreto|mejor|problema|solución|respuesta)\?|¿te suena\?"
    r"|\btodos hemos estado ahí\b|\b(?:y|pero) (?:eso )?no es todo\b|\bpero hay más\b|\bte (?:contamos|cuento|contaré|voy a contar) un secreto\b"
    r"|\bpero aquí está (?:la cuestión|el truco|lo interesante)\b|¿(?:y )?sabes (?:qué|cuál) es lo mejor\?",  # S17 staged questions
    r"\bingres(?:a|e|ar|á)\b (?!(?:el|tu|su|un|una|la|los|tus|este|ese|esta) (?:dinero|importe|pago|cheque|sueldo|nómina)\b)"
    r"(?:el|tu|su|un|una|la|los|tus|este|ese|esta|aquí)\b",          # S14: "escribe", not "ingresa el código"
    r"\brespald(?:ar|a|o) (?:de )?(?:tus|mis|los|sus) datos\b|\bcopia de respaldo\b",  # S14: copia de seguridad
    r"\b(?:podés|tenés|querés|sabés|hacés|mirá|probá|fijate|vos sos)\b",  # voseo (vosotros "venís", "decís" and yo "escribí" pass)
    r"^(?![^\n]*¡)[^\n]*(?<!Yahoo)[a-záéíóúñ]!(?!\[)",              # S13 house typography: missing opening ¡
    r"\d(?:%|€)|€\s?\d",                                             # S13 house typography: "25 %", "5 €"
    r"\b\d{1,2}(?::\d{2})? ?(?:AM|PM|a\. ?m\.|p\. ?m\.)(?!\w)|\blos (?:años )?\d0'?s\b",  # S13: 20:00, los noventa
]

COPY = [
    r";|\band it'?s in your\b",                                       # E2, E4 [D]
    r"free forever|gratis para siempre|ずっと無料",
    r"\bis especially helpful\b|\bcan help you\b|\bmakes it easier\b|\bhelps you avoid\b",
    r"\b(?:dependable|steady|thoughtful|meaningful|quietly|hassle(?:-free)?|effortless\w*"
    r"|streamlin\w*|elevat\w*|stunning|compelling|profound|journey|genuinely|frankly)\b",  # honestly: W23 in WARN
    r"\b(?:say goodbye to|peace of mind|with ease|all in one place|got you covered|look no further|take the \w+ out of)\b",
    r"(?:^|[.!?]\s+)(?:This|That) (?:shows|means|makes|is why|matters|ensures|lets|helps)\b",
    r"\bwhen it comes to\b",
    r"^\s*(?:[-*]|\d+\.)\s+\*\*[^*]+\*\*\s*[:：]",                  # bold-label bullets
    r"^\s*(?:[-*]\s*)?[✅❌⭐⚠✨\U0001F300-\U0001FAFF]",            # emoji bullets (✓ is allowed)
    r"→",
    r"さまざまな|様々な|重要です|あなた",
    r"！.*！",
    r"\band it (?:shows|tells you)\b",                              # E4 [D]. "and it works out" is approved and passes
    r", no (?:guessing|fuss|hassle|stress|drama|spreadsheets?)\b",
    r"\b(?!(?:19|20)\d{2}\b)(?:\d{1,3}(?:,\d{3})+|\d{4,}|\d+(?:\.\d+)?[km])\+?\s+(?:(?:happy|active|satisfied|verified|loyal)\s+)?"
    r"(?:users|customers|groups|teams|travell?ers|people|members|subscribers|downloads|companies|reviews)\b",  # social proof counts
    r"\b(?:trusted|loved) by\b|\bjoin (?:thousands|millions|hundreds) of\b",
    r"\b(?:ready to get started|let'?s get started|get started (?:today|now)|what are you waiting for|don'?t miss out)\b",
    r"\b(?:in|with) (?:just )?(?:a few|a couple of|one|two|three) (?:clicks|taps)\b|\bin (?:mere |just )?seconds\b|\bin no time\b",
    r"(?:^|[.!?]\s+)imagine (?:a|an|the|if|never|having|being|no)\b",
    r"\bmeet \w+[,:] (?:your|the) (?:new|smarter|easiest|simplest|ultimate)\b",
    r"\b(?:on a mission to|passionate about|at the intersection of|visionary)\b",
    r"\b(?:myriad|plethora|countless|a wide (?:range|variety|array) of|numerous)\b",
    r"\b(?:focus on what (?:really )?matters|smarter,? not harder|best of both worlds|something for everyone)\b",
    r"\b(?:intuitive\w*|user-friendly|effortless\w*)\b",
    r"\b(?:zero|no) (?:headaches?|hassles?|stress|drama|fuss)\b",
    r"を提供(?:します|しています|する)|を可能に(?:します|する|しました|しています)",
    r"できます。[^。\n]{0,40}できます。[^。\n]{0,40}できます。",          # J8: できます three times in a row
    # --- English, added 2026-11-29 from the style-guide audit
    r"\b(?:purchas(?:e|es|ed|ing) (?:a|an|the|your|it|pro|premium)|assist(?:s|ed|ing)? (?:you|with)|obtain(?:s|ed|ing)?|prior to"
    r"|in the event (?:that|of)|with regards? to|in regards? to|pertaining to|subsequently|ascertain\w*|whilst|amongst|thereby"
    r"|herein|aforementioned)\b",                                  # E13
    r"\b(?:allows?|enables?|empowers?|permits?) (?:you|users|everyone|people|groups?|friends|members|teams?) to\b",  # E16
    r"(?<![\w.])(?:e\.g|i\.e)\.|(?<![\w.])etc\b\.?",                  # E17
    r"\b(?:incredibly|truly|totally|absolutely|literally|insanely|ridiculously|extremely|super-(?:easy|simple|fast))\b",  # E18
    r"\b(?:completely|totally|absolutely|entirely|100%) free\b|\bfree gift\b|\beach and every\b|\badded bonus\b|\bend result\b"
    r"|\bfirst and foremost\b|\bany and all\b|\bfree of charge\b",   # E18 redundant pairs
    r"\b(?:the|our) (?:best|simplest|easiest|fastest|smartest|only|most (?:powerful|complete|intuitive)) (?:bill|expense|split\w*"
    r"|app|tool|solution|choice)\b|(?<!\w)#1\b|\bnumber one\b|\b(?:100%|completely|totally|fully) (?:secure|safe|accurate)\b"
    r"|\bbank[- ](?:level|grade)\b|\bmilitary[- ]grade\b",          # E19
    r"\b[a-z]+\((?:s|es)\)",                                        # E23
    r"\b(?:obviously|of course|needless to say|as (?:every|any)one knows|everybody knows)\b",  # E15
    r"\b(?:you guys|hey guys|guys[,!]|crazy|insane(?:ly)?|lame|dumb|sanity check|grandfathered|whitelist\w*|blacklist\w*"
    r"|man-hours|manpower)\b",                                     # E25
    r"\b(?:make|makes|made|making|perform\w*|conduct\w*|carr(?:y|ies|ied) out|provide\w*|give|gives|take|takes) (?:a |an |the )?"
    r"(?:selection|decision|calculation|adjustment|reduction|confirmation|contribution|assessment|evaluation|investigation"
    r"|modification|determination)\b",                             # U12
    r"\b(?:do|does|did|is|are|was|were|has|have|could|would|should) not\b",  # E27
    r"\bkey (?:features?|benefits?|insights?|considerations?|factors?|highlights?|advantages?|differentiators?)\b",  # E24
    # --- Japanese, added 2026-11-29 from the Japanese audit
    r"[ぁ-んァ-ヶ一-龠々ー][!?](?![=!?\w])",                        # J12: half-width ! and ? after Japanese
    r"(?:^|[。\s])(?:結論|答え|正解|秘訣)(?:は)?[:：]\s*\S",            # U9: colon reveal
    r"をサポート(?:します|しています)|を実現(?:します|しました|できます)|(?:が|も)可能(?:です|になります|となります)",  # J14
    r"あらゆる(?:シーン|場面|ニーズ|精算|割り勘)|(?:幅広い|さまざまな|様々な)(?:シーン|用途|ニーズ)|シーンに(?:対応|合わせ)"
    r"|(?:快適|スムーズ|シームレス|新しい|特別|最高)な(?:体験|ひととき)|体験を(?:提供|お届け)|もっと便利に|(?:かんたん|簡単)・?便利",  # J14
    r"(?:多くの|たくさんの)(?:方|人|ユーザー|お客様)(?:に|が|から)(?:ご)?(?:利用|愛用|支持|好評)|\d[\d,]*万?(?:人|件|組|社)(?:以上|超)?"
    r"(?:の(?:方|ユーザー))?(?:が|に)(?:利用|愛用|導入)|大人気の|口コミで(?:人気|話題|評判)|満足度\s?\d|(?:No\.?\s?1|ナンバーワン)の",  # U3
    r"(?:今すぐ|さっそく)[^。！!\n]{0,12}(?:始め|使って|使い|試して|試し|登録|ダウンロード)|この機会に(?:ぜひ)?|お見逃しなく"
    r"|(?:使お|始めよ|はじめよ|試そ)う[！!]",                          # U23
    r"(?<=[ぁ-んァ-ヶ一-龠ー、。])\"[ぁ-んァ-ヶ一-龠ー][^\"\n]{0,20}\"",   # J22: ASCII quotes for emphasis
    r"(?:精算|割り勘|計算|管理|記録)(?:を|が)?(?:シンプルに|スマートに)|(?:複雑|面倒)な[^。\n]{0,8}を(?:シンプル|簡単|かんたん)に",  # J14
    r"させていただ|くださいませ|(?:で|が)ござい(?:ます|まし)|賜(?:り|る)|存じ(?:ます|上げ)|幸甚|何卒|ご査収"
    r"|いただけますと幸い|いただければ幸い",                           # J0 [D]: stiff keigo
    r"[ぁ-んァ-ヶ一-龠々ー] +[A-Za-z0-9][\w.+\-]*(?: [A-Za-z][\w.+\-]*)* ?[ぁ-ん]"
    r"|(?<![A-Za-z,'\"=+×÷*/-] )(?<![@./\w])(?!\d+[.)] )[A-Za-z0-9][A-Za-z0-9_.+\-]* +[ぁ-んァ-ヶ一-龠々ー]+[ぁ-ん、。]"
    r"|[ぁ-んァ-ヶ一-龠々ー] +\d+[ぁ-んァ-ヶ一-龠々ー]",                # J0b [D]: no space between Japanese and Latin or digits
    r"[ｦ-ﾟ]|[０-９Ａ-Ｚａ-ｚ]",                                        # J24: half-width kana, full-width digits and letters
]

COPY_ES = [
    r"\b(?:diversos|numerosos|múltiples)\b",
    r", (?:así |lo que )?(?:permitiendo|facilitando|garantizando|asegurando|evitando|ofreciendo|brindando|proporcionando|aportando"
    r"|convirtiéndo(?:se|la|lo)|haciendo (?:que|más|posible)|logrando|consiguiendo|ayudando|generando|mejorando|reduciendo"
    r"|ahorrando|eliminando|simplificando|optimizando|creando)\b",  # S10: gerund of consequence (a plain gerund after a comma passes)
    r"\b(?:te|os|le|les|nos) permit(?:e|en|irá|irán)\b",
    r"\b(?:sin esfuerzo|al instante|en segundos|con un (?:solo )?clic)\b|\bexperiencia (?:fluida|intuitiva)\b|\bintuitiv[oa]s?\b",
    # --- moved from ALWAYS_ES 2026-11-29: ordinary in human Spanish prose, stiff or staged in copy
    r"\bcabe (?:destacar|señalar|mencionar)\b",                      # S4
    r"\bno (?:solo|sólo) [^.]{1,80}\bsino\b",                         # S6: additive "no solo... sino también"
    r"\b(?:asimismo|por consiguiente|dicho esto|en este sentido)\b", # S9
    r"(?<![\d.,])\d{1,3},\d{3}(?![\d,])",                           # 65,180 written the English way (4,490 is a Spanish decimal)
    # --- Spain Spanish, added 2026-11-29 from the Spanish audit
    r"¿a qué esperas\?|\bno te lo pierdas\b|\b(?:empieza|únete|regístrate|descárga(?:la|te)|pruéba(?:lo|la))(?: gratis)? (?:ya|hoy"
    r"|ahora(?: mismo)?)\b|(?:^|[.!?¡]\s*)descubre\b",              # U23, S8
    r"(?:^|[.!?]\s+)esto (?:significa|permite|demuestra|garantiza|te ayuda|ayuda a|facilita)\b|\b(?:te|os) ayuda(?:rá)? a\b"
    r"|\bpuede ayudarte a\b|\bhace (?:que (?:todo )?sea )?más fácil\b|\bte facilita (?:la vida|las cosas)\b",  # S20
    r"\b(?:fácil|sencill[oa]|rápid[oa]|intuitiv[oa]|cómod[oa]|segur[oa]|eficaz|eficiente|práctic[oa]|simple|transparente|ágil"
    r"|flexible)s? (?:y|e) (?:fácil|sencill[oa]|rápid[oa]|intuitiv[oa]|cómod[oa]|segur[oa]|eficaz|eficiente|práctic[oa]|simple"
    r"|transparente|ágil|flexible)s?\b",                             # S18: stock adjective pair
    r"\bcuentas claras(?:,| y)? (?:el chocolate espeso|amistades largas|conservan la amistad|amistad larga)"
    r"|(?:^|[.!?¡]\s*)imagina (?:que|un|una|poder|no|lo)\b",        # S17: the proverb, "Imagina..."
    r"\b(?:tu|el) (?:mejor )?aliad[oa] (?:para|perfecto|ideal)\b|\bla (?:solución|herramienta|app) (?:perfecta|ideal|definitiva)\b"
    r"|\bpensad[oa]s? para ti\b|\btodo lo que necesitas\b|\btoma el control\b|\bhaz más con\b|\bcon total tranquilidad\b"
    r"|\bsin estrés\b|\bsin dramas\b",                               # S8, S15
    r"\b\d+\+ (?:monedas|divisas|idiomas|usuarios|herramientas|funciones|países)\b",  # S13: "más de 150 monedas"
    r"(?:^|[.!?¡¿]\s*)(?:definitivamente|adicionalmente)\b|\bdefinitivamente (?:vale la pena|merece la pena|es|la mejor)\b",  # S7
    r"\b(?:proporciona\w*|solicita(?:r|s)?|requiere\w*|desea(?:s|r)?|tener la oportunidad de|tienes la oportunidad de"
    r"|acerca de)\b",                                                # S9: Microsoft es-ES formal words
]

WARN = [
    r"\b(?:essential|vital|alongside|specifically|enhanc\w*|clearer|practical|unlock\w*|in practice)\b",
    r"本記事では|この記事では|これにより|一長一短|バランスが重要|私たち",
    r"することで、[^。]*することで",                                # two in one sentence
    r"\bmore than (?:just|merely|simply)\b",
    r"(?:^|[.!?]\s+)(?:notably|indeed|interestingly|importantly|crucially|firstly|secondly|thirdly)\s*,",
    r"\b(?:the (?:truth|reality|bottom line) is|in a nutshell|long story short|that being said|simply put|at the end of the day|to put it simply)\b",
    r"\bthe (?:hard|tricky|interesting|new|best|real|fun|important|good) part (?:is|was)\b|\bthe part (?:that|worth)\b",
    r"\b(?:i'?m not saying|don'?t get me wrong|this is not to say|one might be tempted|a tempting (?:approach|option) would be|you might think)\b",
    r"(?:^|[.!?]\s+)here'?s (?:how|why|what)\b",
    r"(?:^|[.!?]\s+)by \w+ing\b[^.!?]{0,80}\byou(?:'ll| can| will| get)\b",
    r"\bthink of (?:it|\w+) as (?:a|an|your)\b",
    r"\?\s+(?:No|Yes|Absolutely|Nope|Not quite|Simple|Easy|Not really)[.!]",          # self-answered question
    r", (?:making (?:it|them|sure|everything)|allowing (?:you|users|everyone)|giving you|letting you)\b",
    r"\b(?:let me know if|don'?t hesitate to|happy to help|i'?d be happy to)\b",
    r"^#{1,6}\s+(?:the |a )?(?:hidden|real|silent|secret|true|ultimate|surprising|unspoken) (?:cost|truth|problem|trap|killer|danger|reason|secret)\b"
    r"|^#{1,6}\s+the \w+ trap\b",                                 # dramatic heading
    r"(?:(?<![/\w.-])[a-z]{2,}-[a-z]{2,}(?:-[a-z]{2,})*(?![\w/.-])[^.!?\n]*?){4}",   # four hyphenated compounds in a sentence
    r"^#{1,6}\s.*\*\*",                                            # bold inside a heading
    r"\bnot (?:widely|publicly|extensively) (?:documented|available|disclosed)\b",
    r"\b(?:functions|acts|operates) as an?\b",
    r"\b(?:lean(?:s|ing)? into|doubl(?:e|es|ing) down|touch base|circle back|moving forward|pain points?|let'?s unpack"
    r"|unpack (?:this|that|why|what|how)|value proposition|nuanced|unprecedented|endeavou?r\w*|harness\w*|encompass\w*|realm)\b",
    r"\bwhether (?:it'?s|you'?re|you are) [^.!?]{1,40}\bor\b",
    r"(?:^|[.!?]\s+)no more \w+",
    r"\bthe (?:easiest|simplest|smartest|best|fastest) way to\b",
    r"\b(?:as you can see|it turns out)\b",
    r"\b(\w{4,}), (\w{4,}), (?:and|or) (\w{4,})[.!?]",                 # Oxford-comma triad ending a sentence
    r"(?:^|[.!?]\s+)honestly[?,]",
    # --- English, added 2026-11-29 from the style-guide audit
    r"\bsomething went wrong\b",                                     # E20
    r"\b(?:currently|at this time|at the present time|at present|as of (?:now|today)|in the near future|coming soon)\b",  # E26
    r"\bwill (?:be able to|allow|help|let|enable|automatically|instantly)\b",  # E26
    r"\b(?:may|might) be able to\b",                                 # E26
    r"\bnot (?:uncommon|unlike|unusual|impossible|insignificant|unreasonable|unhelpful|bad|without|un\w+able)\b",  # E33
    r"(?:^|(?<=[.!?]\s))there (?:is|are|was|were) (?:a|an|many|several|some|lots)\b",  # E16
    # --- Japanese
    r"完全に|完璧な|最高の|最先端の|大幅に|非常に|極めて|圧倒的",
    r"ケース・?バイ・?ケース|一概には言え|人それぞれ|賛否が分かれ|メリットもあればデメリットも|場合によります",  # false balance
    r"を行(?:う|い|っ|います)|が行われ|を実施(?:する|します|し)",
    r"(?:かもしれ|可能性があ|場合があ|こともあ|とは限ら)[^。]*(?:かもしれ|可能性があ|場合があ|こともあ|とは限ら)",  # stacked hedges
    r"手触り|熱量|肌感|腹落ち|等身大|血の通った|地に足のついた|本質的|営み|寄り添|ソリューション|エクスペリエンス|物語って|浮き彫りに|如実に",
    r"(?:思考|考え方|習慣|マインド|人生|働き方)(?:の|を)(?:OS|アップデート|インストール|ハック|リファクタ)",
    r"です。[^\n]*である。|である。[^\n]*です。",                     # mixed styles
    r"(?:例えば|具体的には|以下|次に)。\s*$",
    r"橋渡し|不可欠",                                                 # literal in tech prose, so warn only
    # --- Japanese, added 2026-11-29 from the Japanese audit
    r"(?:を|について)(?:詳しく)?見ていきます",
    r"^#{1,6}\s.*[\U0001F300-\U0001FAFF✅✨⚠]",                      # U18: emoji in a heading
    r"(?:大切|重要|大事|肝心)なのは[、,]?[^。\n]{0,40}(?:ことです|こと。|点です)|ポイントは[、,]?[^。\n]{0,40}(?:ことです|点です|こと。)",  # J20
    r"静かに(?:壊れ|失敗|落ち|動かなくな)|黙って(?:スキップ|無視|失敗|捨て|握りつぶ|落ち)|(?:安全|保守|厳し|寛容|無効|有効|オフ|オン|削除"
    r"|残さない|残す|失敗|拒否|許可|明示)(?:の)?(?:側|方向)に倒|地味に効|時間を溶か|(?:が|も)(?:地味に|じわじわ)?効いてくる|事故(?:る|った|りやすい)|正本",  # J18
    r"ことを示して(?:いる|います)|傾向を示して|ことが確認されて(?:いる|います)|を意味して(?:いる|います)",  # U4: detached reporting
    r"^#{1,6}\s.*(?:の重要性|を徹底解説|徹底比較|決定版|知っておきたい\d+つ|すべき\d+つの理由)",  # U18
    r"アクティビティ|グループイベント|ライフスタイル|エンゲージメント|ワンストップ|ユーザー体験",  # J15
]

WARN_STYLE = [                                                     # house style and mechanical checks: print like warn, but not AI tells,
    # so they don't count toward a cluster
    r"\bvia\b",                                                     # E17
    r"\b(?<!right-)(?<!double-)click(?:s|ed|ing)?\b",                 # E22
    r"(?:^|(?<=[.!?]\s))(?:[^\s.!?]+[ \t]+){39,}[^\s.!?]+[.!?](?=\s|$)",   # E28: a sentence of 40+ words
    r"^#{1,6}\s.*[^.]\.\s*(?:\{#[\w-]+\})?\s*$|^#{1,6}\s.*:\s*(?:\{#[\w-]+\})?\s*$",  # E31
    r"\w(?:\.\.\.|…)(?:\s|$)",                                       # E32
    r"(?-i:(?<=[a-z]) & (?=[a-z]))",                                 # E30
    r"^#{1,6}\s*(?:\d+[.．]?\s*)?(?:まとめ|おわりに|さいごに|総括)\s*$",  # U18: house style, common in human posts too
    r"ないことはない|なくもない|ないわけではない|ないとは(?:限ら|言え)ない|なくはない|ないでもない",  # J24: double negatives
    r"であると(?:言え|いえ|考え)",                                    # J24
    r"(?:見|来|寝|着)れ(?:る|ます|ない|た)|(?:食べ|考え|決め|起き|信じ|覚え|出かけ)れ(?:る|ます|ない)",  # J24: ら抜き
    r"が、[^。\n]*が、",                                              # J24: two conjunctive が in one sentence
    r"[^。！？.!?;\n]{101,}[。！？]",                                  # J24: a sentence over 100 characters
    r"申し上げ|恐れ入ります|お手数をおかけ",                           # J0 [D]: stiff keigo outside set phrases
]

WARN_CASE = [                                                      # compiled with re.M only
    r"^#{1,6}\s+(?:\S+\s+)?(?:[A-Z][a-z']+\s+){2,}[A-Z][a-z']+\b",  # Title Case heading
    r"\b[A-Z]{3,}(?: [A-Z]+){2,}\b",                                # ALL CAPS emphasis
]

WARN_ES = [
    r"\bya sea\b|\bsoporta\w*|\bla renta\b|\bsimplemente\b|\bsin complicaciones\b"
    r"|\bgestionar\b|\ben base a\b|\ba nivel de\b|\baquí tienes\b|\bcarros?\b",
    r"\bes por (?:ello|eso) que\b",                                   # calque (que galicado)
    r"\bse (?:posiciona|erige|consolida|presenta) como\b|\bfunge como\b",
    r"\btanto si [^.]{1,60}\bcomo si\b|\bya seas? (?:un|una|de)\b|\bya sea que\b",
    r"\b(?:brújula|hoja de ruta|piedra angular|ADN de)\b",
    r"\b(?:juega|juegan|desempeña|desempeñan) un papel\b",           # moved from ALWAYS_ES: Fundéu accepts it
    # --- Spain Spanish, added 2026-11-29 from the Spanish audit
    r"\bagreg(?:a|ar|ue|ues|ó|ado|ada|ados|adas|aste)\b",           # S14: añadir
    r"\bal final del día\b|\bsin (?:hacer )?preguntas\b|\ba lo largo del tiempo\b|\bmantener (?:todo|las cosas) (?:simple|ligero|sencillo)\b"
    r"|\bconoce a (?:<\w+>)?\w+(?:</\w+>)?,|\b(?:regalos?|viajes?) grupal(?:es)?\b",     # S7, S15 calques
    r"(?-i:^(?:#{1,6}\s+|\s*(?:title|meta_title|heading)\s*:\s*\"?)(?:\S+\s+)?(?:[A-ZÁÉÍÓÚÑ][a-záéíóúñ']+\s+){2,}"
    r"[A-ZÁÉÍÓÚÑ][a-záéíóúñ']+\b)",                                   # S13: Title Case heading or title
]

STYLE_ES = [                                                       # Spanish register and mechanical checks: print like warn,
    # never count toward a cluster
    r"\brealiza\w*\b|\b(?:llevar|llevan?|lleva) a cabo\b|\butiliza\w*\b",  # S9
    r"\ba través de\b|\bcon (?:respecto|relación) a\b|\ben relación (?:con|a)\b|\bpor parte de\b|\bcon el (?:fin|objetivo|propósito) de\b",
    r"\b(?:es|son|fue|fueron|será|serán) \w+(?:ad|id)[oa]s? (?:\w+mente )?por\b",  # S11: ser + participle + por
    r"\bcuenta con\b",                                              # E10: "tiene"
    r"\btransacci(?:ón|ones)\b",                                     # S14: gasto, pago, movimiento
    r"(?<![\w/-])(?:multi|anti|super|súper|auto|pre|post|eco|micro|mini|semi|ultra|hiper|inter)-(?-i:[a-záéíóúñ]{3,})\b",  # S13: multimoneda
    r"\b(?:\w+), (?:\w+), y (?:\w+)[.!?]",                            # S13: no comma before "y" in a list
    r"\bsólo\b|\b(?:éste|ésta|ése|ésa|aquél)\b",                      # S13: solo, este
    r"\bvideos?\b",                                                 # S2: vídeo
    r"(?-i:\b\d{1,2} de (?:Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Octubre|Noviembre|Diciembre)\b"
    r"|\b(?:el|los|este|cada|próximo) (?:Lunes|Martes|Miércoles|Jueves|Viernes|Sábado)\b(?! Santo))",  # S13: lowercase months, days
    r"(?:^|[.!?]\s+)(además|asimismo|también|igualmente|adicionalmente|sin embargo|por otra parte|por otro lado)\b[^.!?]{3,}[.!?]\s+\1\b",
    r"\b(?!(?:triste|chiste|existe|consiste|insiste|resiste|persiste|asiste|desiste|subsiste|viste|reviste|embiste|despiste"
    r"|contraste|desgaste|traste|engaste|baste|quiste|alpiste)\b)\w{2,}(?:aste|iste)\b",  # S21: a recent past takes "has añadido"
    r"\b(?-i:[A-Z]{2,}s)\b",                                         # S13: los PC, las API
]

FINAL = [                                                          # --final: unfilled placeholders
    r"【[^】\n]*】",
    r"\[(?:needs|your)\b[^\]\n]*\]|\{\{[^}]+\}\}|(?-i:\bTODO\b)",
]


def comp(ps, flags=re.I | re.M):
    return [re.compile(p, flags) for p in ps]


args = sys.argv[1:]
copy_mode = "--copy" in args
final_mode = "--final" in args
force_es = "--lang" in args and args[args.index("--lang") + 1] == "es"
extras = [args[i + 1] for i, a in enumerate(args) if a == "--extra"]
files = [a for i, a in enumerate(args) if not a.startswith("--") and not (i and args[i - 1] in ("--lang", "--extra"))]
TIERS = {"fail": ALWAYS, "case": ALWAYS_CASE_SENSITIVE, "copy": COPY, "es": ALWAYS_ES, "warn": WARN, "style": WARN_STYLE}
for x in extras:
    for raw in open(x, encoding="utf-8"):
        raw = raw.strip()
        if raw and not raw.startswith("#"):
            tier, rx = raw.split(":", 1)
            TIERS[tier.strip()].append(rx.strip())

ALL, CASE, ART = comp(ALWAYS), comp(ALWAYS_CASE_SENSITIVE, re.M), comp(ARTICLE)
ES, CP, CPES, W, WES = comp(ALWAYS_ES), comp(COPY), comp(COPY_ES), comp(WARN), comp(WARN_ES)
WC, WS, WSES, FIN = comp(WARN_CASE, re.M), comp(WARN_STYLE), comp(STYLE_ES), comp(FINAL)


def is_es(f):
    b = f.rsplit("/", 1)[-1]
    return force_es or "/es/" in f or b in ("es.md", "es.yml") or ".es." in b or "-es." in b


def is_year_title(line):                                           # 【2026年版】 in a title or heading is fine
    return "年版" in line and re.match(r"\s*(?:#|title\s*:)", line, re.I)


def scan(f):
    """Return (problems, notes, warnings, hits). Problems and warnings are (line_no, text) pairs, notes are
    cluster and count fails, and hits are ((pattern, match), line_no) for --compare."""
    es = is_es(f)
    yaml = f.endswith((".yml", ".yaml"))
    fail_pats = [BASE] + ALL + CASE + (ES if es else []) + (CP + (CPES if es else []) if copy_mode else ART)
    warn_pats = W + WC + (WES if es else [])
    style_pats = WS + (WSES if es else [])
    problems, notes, warnings, hits = [], [], [], []
    fence = False
    bangs = zehi = justs = 0
    para = []                                                      # (line_no, warn pattern) in the current paragraph

    def close_para():
        kinds = {p for _, p in para}
        if len(kinds) >= 3:
            notes.append(f"cluster: {len(kinds)} warnings in one paragraph at line {para[0][0]}")
        para.clear()

    for i, raw in enumerate(open(f, encoding="utf-8"), 1):
        if raw.lstrip().startswith(("```", "~~~")):
            fence = not fence
            close_para()
            continue
        if not raw.strip():
            close_para()
            continue
        if fence or raw.rstrip().endswith("<!-- slop-ok -->") or (yaml and raw.lstrip().startswith("#")):
            continue
        line = re.sub(r"`[^`\n]*`", "", raw)
        if yaml:
            line = re.sub(r"^(\s*(?:-\s+)?)[\w.-]+:(?=\s|$)", r"\1", line)
        bangs += line.count("!") + line.count("！")
        zehi += line.count("ぜひ")
        justs += len(re.findall(r"\bjust\b|\bsolo\b", line, re.I)) + line.count("だけ")
        failed = [p for p in fail_pats if p.search(line)]
        if final_mode:
            failed += [p for p in FIN if p.search(line) and not (p is FIN[0] and is_year_title(line))]
        warned = [p for p in warn_pats if p.search(line)]
        styled = [p for p in style_pats if p.search(line)]
        hits += [((p.pattern, m.group(0).lower()), i) for p in failed + warned + styled for m in p.finditer(line)]
        if failed:
            problems.append((i, raw.strip()[:160]))
        elif warned or styled:
            warnings.append((i, raw.strip()[:160]))
            para.extend((i, p.pattern) for p in warned)
    close_para()
    if copy_mode:
        for n, lim, what in ((bangs, 1, "exclamation marks"), (zehi, 1, "ぜひ"), (justs, 2, "just/だけ/solo")):
            if n > lim:
                notes.append(f"{n} {what} (at most {lim})")
    return problems, notes, warnings, hits


def facts(text):
    """Numbers, amounts, URLs and quoted or backticked words: what an edit must keep."""
    urls = re.findall(r"https?://[^\s)>\]」]+", text)
    bare = re.sub(r"https?://[^\s)>\]」]+", " ", text)
    nums = re.findall(r"[¥￥$€]\s?\d[\d,.]*\d|[¥￥$€]\s?\d|\d[\d,.]*\d\s?(?:€|円)|\d\s?(?:€|円)|(?<![\w.,])\d+(?:[.,]\d+)*", bare)
    quoted = re.findall(r"`([^`\n]+)`|\"([^\"\n]+)\"|「([^」\n]+)」|«([^»\n]+)»", bare)
    return {"url": set(u.rstrip(".,;:!?") for u in urls), "number": set(nums), "quoted": {next(q for q in g if q) for g in quoted}}


def compare(old, new):
    a, b = open(old, encoding="utf-8").read(), open(new, encoding="utf-8").read()
    fa, fb = facts(a), facts(b)
    lost = [(k, x) for k in ("number", "url") for x in sorted(fa[k] - fb[k])]
    lost += [("quoted", x) for x in sorted(fa["quoted"]) if x not in b]
    for k, x in lost:
        print(f"lost {k}: {x}")
    old_hits = {}
    for h, _ in scan(old)[3]:
        old_hits[h] = old_hits.get(h, 0) + 1
    added = []
    for h, i in scan(new)[3]:
        if old_hits.get(h, 0):
            old_hits[h] -= 1
        else:
            added.append(h)
            print(f"new hit {new}:{i}: {h[1]}")
    tok = lambda t: re.findall(r"[A-Za-z0-9]+|\S", t)
    ratio = 1 - difflib.SequenceMatcher(None, tok(a), tok(b), autojunk=False).ratio()
    print(f"change ratio {ratio:.2f}" + (" (above 0.30: more than an edit)" if ratio > 0.30 else ""))
    print(f"{len(lost)} lost, {len(added)} new hits")
    sys.exit(1 if lost or added else 0)


if "--compare" in args:
    k = args.index("--compare")
    compare(args[k + 1], args[k + 2])

fails = warns = 0
for f in files:
    problems, notes, warnings, _ = scan(f)
    fails += len(problems) + len(notes)
    warns += len(warnings)
    for _, out in sorted([(i, f"{f}:{i}: {t}") for i, t in problems] + [(i, f"warn {f}:{i}: {t}") for i, t in warnings]):
        print(out)
    for t in notes:
        print(f"{f}: {t}")
print(f"{fails} hits, {warns} warnings")
sys.exit(1 if fails else 0)
