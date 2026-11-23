# Voice: copy that doesn't read as AI-written

The general rules for any product's copy in English, Japanese and Spain Spanish: listings, descriptions, bios, press releases, blog posts, articles, emails. Built on 2026-11-29 from David's own flags and seven anti-AI-writing sources, then reviewed by Fable (sources in `~/workspace/wariwari-seo/research/`). Extended the same day with ideas from the anti-slop skills on GitHub (see Sources).

Rules marked **[D]** are David's own. The project's voice file adds product rules (claims, must-mention features, approved lines) and wins where the two disagree. Facts come only from the project's brand file. Examples come from wariwari, a bill-splitting app. They show the pattern, not rules for other products.

Run `python3 -I ~/.claude/skills/write-copy/scripts/slop_check.py <file>`, adding `--copy` for listings, descriptions and bios. Checks marked *(checked)* are in the script. Some checks are house style rather than signs of AI (spacing, sentence length, まとめ headings): they keep our copy consistent, and they say nothing about who wrote someone else's text.

## The test [D]

Read it out loud. Would a friend say it like that when recommending the product? If it sounds like a spec sheet, a press release or a translation, rewrite it.

Second test: could this sentence describe any product? If yes, replace it with something only this one does.

## 1. Every language

**U1. Start from a real moment or feeling, not an abstract claim. [D]**
- Flagged: "Splitting costs after a trip or a night out shouldn't be the hard part."
- Better: "Someone always ends up covering more, and nobody likes chasing friends for money."
- Japanese that works: 「旅行や飲み会の立て替え、最後の精算でモヤモヤしていませんか？」 <!-- slop-ok -->

**U2. Don't narrow the product to one use. [D]** If it serves several cases, the opening doesn't pick one. wariwari is for dinners, trips, rent and events, and an opening about trips only undersold it (flagged: "The trip's over, the receipts are a mess…").

**U3. Never invent.** No made-up users, numbers, quotes or reviews, and no social proof the brand file doesn't hold, even without a number (`loved by`, `trusted by`, `join thousands of`, `多くの方にご利用いただいています`, `口コミで人気`). That includes `こんなときに使われています`, which claims usage. Say 「こんなときに使えます」. *(checked, --copy)* A first-person story appears only if it happened to the author. A hypothetical scene uses the ordinary case, not a cute detail.
- Bad: `Over 10,000 groups settled up last month.`
- Bad: `even the friend who only came for dessert`
- Better: "Each expense is converted at the rate on the day you paid."
- Bad: `Loved by travellers everywhere.`
- Better: "Free, and no ads."

A missing fact stays missing. Say what the source doesn't show, or leave a placeholder for David. Never fill the gap with "likely".
- Bad: `Splitwise likely limits expenses to push people to Pro.`
- Better: "Splitwise's help page doesn't say why there is a daily limit." (with the page and month, E8)

**U4. Say what it does, not how good it is.** Products and abstract nouns don't think or act: no app that understands, knows or cares, no numbers that tell a story. A person or the app does a concrete thing. In Japanese that also means no spec verbs (`〜をサポートします`, `〜を実現します`, J14) and no detached reporting (`〜を意味しています`, `〜ことを示しています`).
- Bad: `a dependable, hassle-free way to split costs`
- Better: "Friends join with a link, no account or app needed."
- Bad: `wariwari understands how your group spends.` / `数字がグループの本音を物語っています。`
- Better: "wariwari keeps a running balance for each person." / 「金額を並べると、誰が多く払っていたかすぐわかります。」

**U5. Pick features from the product's landing page [D]**, so listings match what people see on the site. The project's voice file lists them.

**U6. No price in promo copy. [D]** Say free and no ads where true, and leave paid plans and prices to the pricing page. Flagged: "✓ 広告なし・基本無料（プレミアムは¥980の買い切り）". Must-mention features and claim rules are in the project's voice and brand files.

**U7. Match who makes it.** A one-person project never says "our team", 弊社, 当社, `運営チーム`, `私たち` or "nuestro equipo", and has no footer heading like `会社`. The maker writes "I" (自分, 私).

In Spanish the corporate plural hides in the verb ending (`la hacemos`, `te devolvemos`, `no vendemos`), so banning "nuestro equipo" catches almost none of it (S16).

**U8. State the point. No contrast set up to knock down.** That covers `not X but Y`, `more than a calculator, it's ...`, the tail `a link, not an app`, and `No sign-ups. No downloads. Just a link.` A contrast is fine when readers really believe the first half. In Japanese, 〜ではなく for a plain correction is everyday grammar (「現金ではなくPayPayで払った」). The tell is the abstract reframe (`単なる〜ではなく、〜です`, J11).
- Bad: `wariwari is more than a calculator, it's peace of mind for your group.`
- Better: "wariwari keeps a running tab, so nobody has to remember who paid for the taxi."
- Fine: "You don't need an account to join. Just open the link."

**U9. No announcing, no staging.** Cut `this matters`, `it's worth noting`, `Here's the thing`, `The result?`, `Picture this`, a colon used for a reveal, and a question that the next fragment answers. Cut reader-mind tags and teasers too (`Sound familiar?`, `We've all been there`, `You might be wondering`, `But that's not all`, `And it gets better`), and sayings or morals dressed as truths: end on the last fact or the invitation (U16). The Japanese forms: `ポイントは〜ことです` (J20), `結論：`, and `では、どうすればいいのでしょうか？` before the answer. *(checked: the colon reveal, --copy)*

Spanish has its own set: `¿El resultado?`, `¿Te suena?`, `Imagina...`, `Y eso no es todo`, `Te cuento un secreto`, and in bill splitting the proverb `Cuentas claras, amistades largas` (S17). A colon that explains is native Spanish ("No vino: estaba malo"). Only the teaser colon is the tell.
- Bad: `The result? No more awkward money talks.`
- Better: "You see who owes who, and each transfer can be marked as paid."
- Bad: `Because good friends shouldn't fight over money.`
- Better: "Try it next time you split a bill!"

**U10. Say each thing once.** No sentence that repeats the one before, no recap at the end, no lede that comes back word for word in the first paragraph. A FAQ answer and a TL;DR are allowed to restate.

**U11. Count what is there.** Three real things make a list of three ("dinners, trips and rent"). Three adjectives chosen for rhythm don't. "From X to Y" only when X and Y are the ends of a scale.
- Bad: `fast, simple and fair`
- Better: "Free, and no ads"
- Bad: `From the first coffee to the last taxi, and everything in between.`
- Better: "Add each cost when you pay, even the small ones."

In Spanish the forced figure is more often a pair of adjectives than a triad (`rápida y sencilla`, `fácil e intuitiva`, S18).

**U11b. Say the idea, not the feature list. [D]** A sentence strung together from three items ("A, B, and C"), whether features, clauses or options, reads as AI even when every item is true. Say the one idea a person would say, and leave the full list to a ✓ checklist. Flagged (2026-11-29): "Pro añade tickets y archivos, gastos recurrentes y la edición de varios gastos a la vez." "this oneline is weird". Approved: "Con Pro puedes adjuntar tickets, repetir gastos cada mes y cambiar varios gastos de una vez." When a list has to stay, give each item its verb, so it reads as things you can do.
- Flagged: "Split any way you like, see who owes who, and friends join from a link with no sign-up."
- Flagged: "A partes iguales, por importes exactos, por porcentajes o por partes, y en varias monedas."
- Better (approved, 2026-11-29): "Reparte los gastos como quieras y en la moneda que sea."

In Japanese the strung-together sentence is the 連用形 chain (`〜を記録し、〜を整理し、〜できます`). A 中黒 list of facts is native and stays, as in the approved ✓ line 「金額・割合・個数でも分けられる」.

**U12. Plain verbs, no tacked-on clause.** Use the verb, not a noun with a light verb. *(checked, --copy: `make a selection`, `perform a calculation`)*
- Bad: `It supports 150+ currencies, ensuring every trip stays stress-free.`
- Better: "It supports 150+ currencies and converts each one at that day's rate."
- Bad: `Make a selection of who joined.` / `精算を行います。` / `Realiza el pago por Bizum.`
- Better: "Pick who joined." / 「精算します。」 / "Paga por Bizum."

**U13. Commit.** One hedge where there is real doubt. In comparisons say who each app suits.
- Bad: `Whether you're a casual traveler or a seasoned planner, it could potentially help.`
- Better: "Pick Splitwise instead if you want a phone app from the store."

A concession says when the claim fails. Don't argue with no one (`I'm not saying`, `don't get me wrong`, `a tempting approach would be`).
- Bad: `Every group is different, but most will find it useful.`
- Better: "If your group only pays in yen, Walica works too."

**U14. Don't repeat a small word.** One "just" (だけ, "solo") per short piece, two in a long one. In Japanese the small words that pile up are だけ, まとめて, すっきり, かんたん and ぜひ. This is about filler words only: keep one name for one thing instead of rotating synonyms (J17).
- Bad: `wariwari keeps the balances. The tool converts currencies, and the platform sends reminders.`
- Better: "wariwari keeps the balances and converts each currency."

Spanish drops the subject, so the native fix for rotating synonyms is to drop it ("wariwari apunta los saldos y convierte cada moneda"), not to repeat the name. Spaniards are taught at school to vary their words, so a pronoun or a dropped subject reads as human, while `la herramienta`, `la plataforma` and `la solución` read as marketing. Ignore a grammar checker that suggests a synonym for a repeated word. The Spanish small words that pile up are "solo", "simplemente", "además" and "también".

**U15. Don't trade one tell for another.** A dash becomes a comma or a full stop, not a semicolon (Japanese has none). A long sentence becomes two, not five fragments. Varying rhythm on purpose shows as much as not varying it. Three sentences in a row with the same opening get merged into the one idea (U11b), not given new openers. In Japanese the monotony is the same ending (J8), and the wrong fix is forcing 体言止め. In Spanish, sentences run longer and join with "y", "que" or "así que", and machine Spanish uses more full stops and fewer commas, so "a long sentence becomes two" must not turn into staccato (S19). A repeat on purpose is fine.
- Bad: `It splits bills. It converts currencies. It needs no account.`
- Better: "Friends join with a link, and each currency is converted at that day's rate."

**U16. End promo copy warmly, with an exclamation where it fits [D]:** "Try it next time you split a bill!" / 「次の旅行や飲み会で、ぜひ使ってみてください。」 One exclamation per piece.

A leftover fact is not an ending. Flagged (2026-11-29): a description that closed on "It never moves money or connects to a bank." ("sounds a bit like AI… it's not a proper closure for the text… it feels isolated and not well connected to the rest"). Put such a fact where it belongs (a ✓ item, a reviewer field, the FAQ) or leave it out, and end on the warm close. [D]

In Japanese the warmth comes from ぜひ and 〜てみてください. ！ is optional, and the approved close has none.

In Spanish the exclamation opens with ¡, and the close stays in tú: "¡Pruébala la próxima vez que toque dividir una cuenta!"

**U17. Descriptions: checklist, not a block of prose. [D]** One short intro (the feeling), then ✓ items, then a friendly closing line. A paragraph of one feature per sentence reads like a feature dump.

**U18. Formatting.**
- ✓ is a plain character, fine in listings. Avoid emoji in descriptions unless the platform is emoji-heavy. **[D]**
- One space after ✓, always: "✓ Friends join with a link", never `✓Friends`. **[D]** ("leave a space right of the checklist icon", 2026-11-29) *(checked)*
- No bold label opening every bullet, no emoji as bullets, no markdown in plain-text fields. Japanese comparison posts can use bold labels in a blog list, where they are normal. Listings can't.
- Headings in sentence case (not in Japanese) that say what the section holds. In Spanish sentence case is the norm, and Title Case is the English habit Spanish readers spot first (S13). Bad: `Why Splitting Bills Matters`. Better: "How to split a bill when not everyone drinks". No dramatic heading (`The hidden cost of group trips`), no metaphor and colon, no template section (`Key takeaways`, `Final thoughts`, `〜の重要性`, `徹底解説`), no bold or emoji inside a heading. Test: could it be a thriller chapter title? *(checked, warn)*
- No recap heading such as `まとめ` either. Human Japanese posts use one often, so this is house style, not a sign of AI.
- No `**En resumen:**` label at the top of a section. Spanish uses "en resumen" to close, so at the top it reads as a translated TL;DR (S5).
- Arrows only in a UI path ("Settings → Connectors").

**U19. Typography. [D]** No en or em dashes, no curly quotes. *(checked in every file)* Also no `--` and no `――`.

Curly quotes don't apply to Japanese, which uses 「」. Half-width ! and ? after Japanese count instead (J12).

In Spanish the raya is correct for asides and dialogue, so the ban is house style there, not a sign of AI. The RAE prefers «», and the house style is straight quotes: one style per site, so «» becomes "" too.

**U20. Adapt, don't translate. [D]** Each language carries the same feeling and promises in its own words. The Japanese and English descriptions open differently, and that's right.

**U21. Keep the product's own words.** Its feature names and search terms (for wariwari: "AI chat", "free", 割り勘, "dividir gastos") stay even if a word list bans them.

**U22. A plain phrase, not a metaphor or a coined label.** J7 covers translated idioms. This covers made-up names for ordinary things and stock metaphors in any language.
- Bad: `the settle-up paradox` / `la brújula de las cuentas del grupo` / `割り勘の新常識` / `精算難民`
- Japanese stock metaphor nouns too: `羅針盤`, `土台`, `車の両輪`, `潤滑油`, `レシピ`, `DNA`.
- Spanish ones: `tu mejor aliado`, `hoja de ruta`, `un antes y un después`, `el faro`.
- Better: "Whoever paid last ends up chasing everyone." / "wariwari apunta quién ha pagado qué."

**U23. The close invites, it doesn't sell.** No generic CTA (`Get started today!`, `Ready to get started?`, `What are you waiting for?`, `今すぐ始めよう`, `wariwariを使おう！`, `この機会にぜひ`, `お見逃しなく`, `¿A qué esperas?`, `¡No te lo pierdas!`, `Únete hoy`). U16's warm close is the model. *(checked, --copy)*

### When not to act

- Leave a phrase alone inside a quote, a title, a product name, or a passage that talks about the phrase.
- Literal senses pass: the `landscape` on a trip, diving in Okinawa, `unlocking` Pro features, the summary that shows totals, お腹を壊す, 地震で壊れる, 氷を溶かす, 事故 in a news story, "a través del navegador", "cuenta con sus amigos" (relies on them).
- Set phrases in legal pages and press releases pass (お問い合わせ先, 〜させていただきます in a 特商法 page).
- These Japanese habits aren't tells: ですよね, しましょう, a sentence that opens with また、, 体言止め, できる and いただく in hiragana, だろう and かもしれない, labeled bullet lists.
- House-style rules (`することができ`, `いかがでしたか` closers, `まとめ` headings, `適切な`) say how we write. Don't use them to judge whether someone else's text was AI-written.
- ✓ fragments ("no account needed") are native to checklists. Keep them.
- Passive is fine when the actor is unknown or doesn't matter. In Spanish the se-passive and impersonal se are the native passive ("El grupo se comparte con un enlace"). Only "ser" + participle + "por" is the one to avoid (S11).
- One warn-tier word is not a finding. Three tells in one paragraph are. *(checked: three different warnings in one paragraph fail)* Formal Spanish (`realizar`, `utilizar`, `a través de`, `cuenta con`, a passive with "por") is common in human prose, so it prints as a style warning and doesn't count toward the three.
- Keep a specific, unusual, true detail even if it reads oddly. That is what human copy looks like.
- **Keep a term in English when the web uses it in English everywhere. [D]** "There are certain pages where leaving the English is better bc its more well understood globally." Flagged: translating the footer's "Changelog" to `Registro de cambios`. Keep "Changelog" in Spanish; in Japanese 更新履歴 is the common word and also fine. Same for "FAQ": use "FAQ" in English and Spanish everywhere, headings included ("FAQ is also preferred in English too btw all the time"); Japanese keeps よくある質問.

## 2. English

**E1. Plain and conversational. [D]** Contractions are fine. Avoid the vocabulary `slop_check.py` lists.

**E2. No semicolons in marketing copy. [D]** *(checked)* Flagged: "Share a link; friends join without signing up." Use a comma, a full stop or "and".

**E3. No "whom". [D]** *(checked)* Say "who owes who", the way people talk. Flagged: "it shows who owes whom". <!-- slop-ok -->

**E4. No robotic cause and effect: "Do X and it does Y", "…and it's in your group". [D]** Flagged:
- "add what everyone paid and it shows who owes whom" <!-- slop-ok -->
- "Tell ChatGPT or Claude '…' and it's in your group"

Better: "Just add expenses as you go, and it works out who owes who." Or lead with the action: "Add expenses by just telling ChatGPT or Claude: '…'".

The approved line also uses "and it". What changed is the lead-in ("Just… as you go") and the verb ("works out"). Judge by ear.

**E5. Words our writers overuse.** Measured for Claude Opus 5.5, so a starting point for other models. Cut them unless they state a fact.
- Rating words: `dependable`, `steady`, `thoughtful`, `meaningful`, `quietly`.
- Helping phrases: `can help you`, `makes it easier`, `helps you avoid`.
- Bad: `wariwari can help you split bills more easily.`
- Better: "Add each expense once, and wariwari keeps the balances."
- Vague quantities: `a wide range of`, `countless`, `numerous`, `myriad`. Give the number. Bad: `Works with a wide range of currencies.` Better: "Works with 150+ currencies."

**E6. No stock app-marketing phrases.** `say goodbye to`, `peace of mind`, `all in one place`, `hassle-free`, `in seconds`, `we've got you covered`, plus the hype words in the checker. The same for staged frames and big-picture openers: `make no mistake`, `the truth is`, `gone are the days`, `in a world where`, and openers like `Notably,` or `Interestingly,`. *(checked)*
- Bad: `Say goodbye to awkward money talks.`
- Better: "Nobody has to ask a friend for money twice."
- Bad: `Gone are the days of spreadsheets after every trip.`
- Better: "After the trip, the app shows who pays who."

**E7. No travel-brochure words in trip posts.**
- Bad: `nestled in the heart of Kyoto`
- Better: "near Kyoto Station"

**E8. Name the source or drop the claim.**
- Bad: `Studies show most groups argue about money.`
- Better: "[App]'s pricing page lists [fact] ([domain], [month year])", with only what you checked.

**E9. Few "This/That" openers.** Join the thought to the sentence before.
- Bad: `Friends join from a link. This means nobody gets left out.`
- Better: "Friends join with a link, so the one without an account can still add what they paid."

**E10. Use is and has.** Not `serves as`, `stands as`, `acts as`, `boasts`, `features` or `offers` when the sentence means is or has.
- Bad: `wariwari serves as a shared wallet for your trip.`
- Better: "wariwari is a shared tab for the trip."

**E11. Hyphens only before the noun.** `an up-to-date rate`, but "the rate is up to date". No string of coined compounds.
- Bad: `Rates are always up-to-date and the app is sign-up-free.`
- Better: "Rates are up to date, and friends join without signing up."

**E12. No "By doing X, you can Y".** The same robotic cause and effect as E4, in another shape.
- Bad: `By adding costs as you go, you can avoid awkward talks.`
- Better: "Just add expenses as you go, and it works out who owes who." (David's approved line)

**E13. Short, plain words.** "buy", "help", "get", "before", "if", "about", not the office word (`purchase`, `assist`, `obtain`, `prior to`, `in the event of`). *(checked, --copy)*
- Bad: `You can purchase Pro prior to your trip.`
- Better: "Buy Pro before the trip."

**E14. No filler politeness.** No `please note`, `kindly`, `please be advised`. Keep "please" for a real request, like asking someone to try again. *(checked)*
- Bad: `Please note that the rate is fixed once the expense is saved.`
- Better: "The rate is fixed once the expense is saved."

**E15. Don't tell readers how easy it is.** No `simply`, `it's that easy`, `super simple`, `obviously`, `of course`. If it's easy, the steps show it. "Just" stays, limited by U14 (it's in David's approved line). *(checked)*
- Bad: `Simply share the link. It's that easy!`
- Better: "Share the link, and friends add what they paid."

**E16. The reader does things, the app doesn't allow them.** No `allows you to`, `enables you to`, `empowers you to`, and no `There are many ways to` opener. "Lets you" is fine for describing a feature. Lead with the action, and drop "you can" where the sentence still works. Same idea as S7's `te permite`. *(checked, --copy)*
- Bad: `wariwari allows you to add expenses in any currency.`
- Better: "Add expenses in any of 150+ currencies."

**E17. Write out `e.g.`, `i.e.` and `etc.`, and say "with" or "through" for `via`.** Screen readers read "eg" as a word, and many readers don't know "ie". A list that starts with "such as" never ends with `etc`. A UI placeholder like `e.g. Tokyo trip` is fine where space is short. *(checked, --copy)*
- Bad: `Split anything (e.g. rent, food, etc.) via a link.`
- Better: "Split rent, food or anything else with one link."

**E18. No intensifiers, no stacked punctuation.** No `incredibly`, `truly`, `totally`, `literally`, `completely free`, `100% free`, `free of charge`, and never `?!` or `!!`. One exclamation mark at a time, and U16's one per piece still holds. *(checked)*
- Bad: `It's incredibly simple and 100% free!!`
- Better: "Free, and no ads."

**E19. Claims you can check.** No self-awarded `simplest app` or `#1`, and no security promise that a single incident would break (`bank-level security`, `100% secure`). Say what the product does. A listicle title like "6 best Splitwise alternatives" is a search term and stays. *(checked, --copy)*
- Bad: `The simplest bill splitting app, with bank-level security.`
- Better: "wariwari doesn't connect to your bank or any payment app."

**E20. Errors and empty states say what happened and what to do.** No `Oops`, `Whoops`, `Uh-oh`, `An error has occurred`. Plain and calm when the reader is stuck, and no exclamation mark. Applies to UI strings and emails. *(checked)*
- Bad: `Oops! An error occurred.`
- Better: "This page didn't load. Try again in a moment."

**E21. Link text names where it goes.** No `click here`, `learn more`, `read more` or `this link` as the whole link. *(checked)*
- Bad: `To see what we collect, [click here](/privacy).`
- Better: "See the [privacy policy](/en/privacy)."

**E22. Verbs that work on any device.** A step that works on phones and computers says "choose", "select" or "press". `Tap` is for phone-only steps and `click` for desktop-only ones. *(checked, warn)*
- Bad: `Click the name of each person who shared the cost.`
- Better: "Choose each person who shared the cost."

**E23. Real plurals.** No `(s)`. *(checked, --copy)*
- Bad: `Add the member(s) who paid.`
- Better: "Add whoever paid."

**E24. No office jargon.** No `no-brainer`, `one-stop shop`, `win-win`, `key features`, `deliver value`, `actionable insights`, `rockstar`. Extends E6. *(checked)*
- Bad: `A no-brainer one-stop shop for group trips.`
- Better: "Put the whole trip in one group."

**E25. Casual, not careless.** No `you guys`, `crazy`, `insane`, `lame`, `dumb`, and no words about age. A group of friends is "everyone" or "the group". *(checked, --copy)*
- Bad: `Hey guys, this saves an insane amount of time.`
- Better: "Everyone adds what they paid, and nobody has to do the sums."

**E26. Present tense, and nothing that dates.** No `will automatically`, `will allow`, `currently`, `coming soon`. Say what it does today, and leave out what hasn't shipped. Extends U13 to `may be able to`. *(checked, warn)*
- Bad: `wariwari will automatically convert each expense.`
- Better: "wariwari converts each expense at that day's rate."

**E27. Contractions.** "doesn't", "isn't", "you're". `does not` sounds like terms of service. Keep the full form for emphasis or legal text. Extends E1. *(checked, --copy)*
- Bad: `wariwari does not send money.`
- Better: "wariwari doesn't send money."

**E28. Short sentences.** Split anything over about 25 words, and keep a paragraph to five sentences. No stacks of modifiers. *(checked: warns at 40 words)*
- Bad: `Add each expense with the person who paid it and the people who shared it, and the app works out who owes who across every currency and every day of the trip without anyone signing up.`
- Better: "Add each expense with who paid and who shared it. wariwari works out who owes who, in any currency."

**E29. Say which dollar when readers use several.** Many countries call their money the dollar. On pages for travelers, write "US$20" or "20 USD" the first time, then "$20". The project's brand file says how its own price reads.
- Bad: `A $180 dinner in Sydney.`
- Better: "An A$180 dinner in Sydney."

**E30. Ampersands only in names, buttons and short labels.** *(checked, warn)*
- Bad: `Split dinners & trips with friends.`
- Better: "Split dinners and trips with friends."
- Fine: "Rent & bills" as a category name. <!-- slop-ok -->

**E31. Headings don't end in a full stop or a colon.** A question mark is fine. Extends U18. *(checked, warn)*
- Bad: `## Split rent by room size.`
- Better: "## How to split rent by room size"

**E32. No ellipsis for suspense.** Fine in a UI placeholder or a cut quote. *(checked, warn)*
- Bad: `And then... nobody paid.`
- Better: "Then nobody paid."

**E33. Say it positively.** No double negatives. *(checked, warn)*
- Bad: `It's not uncommon for a trip to go over budget.`
- Better: "Trips often go over budget."

**E34. American spelling, and the neutral word where US and UK differ. (David's call, 2026-11-29)** "organize", "color", "traveler", "afterward". Say "bill" rather than "check", and "fuel" rather than "gas" or "petrol". A search term keeps its form ("roommate rent calculator"). The project's patterns file can check spelling.
- Bad: `People organising group gifts.`
- Better: "People organizing group gifts."

## 3. Japanese

**J0. Friendly polite, not stiff keigo. [D]** Write like a person at a small company writing its blog or its app: です・ます, warm and plain. No heavy honorifics where plain polite works, and nothing that sounds like a contract, a government notice or a call-centre script. Better to come across as polite and friendly than too tight.
- Bad: `本サービスをご利用いただくことで、精算業務を効率化させていただきます。`
- Better: 「wariwariを使えば、旅行のあとの精算がすぐに終わります。」
- Bad: `ご不明な点がございましたら、お気軽にお問い合わせくださいませ。`
- Better: 「わからないことがあれば、気軽に聞いてください。」
- Style guides and official writing rules (JTF, 公用文) are used only for mechanical checks such as half-width numbers, never for tone.

*(checked, --copy: `させていただく`, `くださいませ`, `でございます` and the like. `申し上げます` only warns, since press releases use it.)*

**J0b. No space between Japanese and Latin letters or numbers. [D]** House style, not an AI tell. Keep the space only inside a name that has one (Claude Code, App Store), after a bare URL or email, and in "vs" titles.
- Bad: `ChatGPT や Claude から wariwari を使えます。`
- Better: 「ChatGPTやClaudeからwariwariを使えます。」

*(checked, --copy)* Other places a space stays: an official name written with one (レコペイ PLUS), math in a worked example, and inline code in a dev article. Mark those lines `<!-- slop-ok -->` if the checker flags them.

**J1. Natural everyday Japanese [D]**, the words people really use for the topic (for 割り勘: 立て替え, 精算, 幹事, 飲まない人). Not textbook or translated. Flagged:
- 「共同生活」 (contract wording)
- 「画面は日本語・英語・スペイン語に対応しています」 (spec sheet)
- 「精算は少ない回数の送金にまとまります」 (translated)

Better for the last one: 「送金はなるべく少ない回数で済みます」.

**J2. できます, not the long form.** *(checked)* This is house style for rhythm. Human writers use the long form often, so it says nothing about who wrote a text. It goes for every verb (`見返すことができます` becomes 「見返せます」), though the checker only catches する.
- Bad: `リンクからグループに参加することができます。`
- Better: 「リンクからグループに参加できます。」

**J3. No `〜することで` chains.**
- Bad: `リンクを共有することで、メンバーは登録することなく参加できます。`
- Better: 「リンクを送れば、友だちは登録なしで参加できます。」

**J4. No template opener or closer.** No `本記事では〜について解説します`, `いかがでしたか`, `参考になれば幸いです`, `〜していきましょう`. These are house style: `いかがでしたか` predates AI tools, and human posts use all of them. Open with the answer or the scene. End on the next action. ぜひ once per piece. Chatbot leftovers are J19. No template empathy or trend opener (`〜な方も多いのではないでしょうか`, `誰もが一度は`, `近年〜が注目を集めています`, `現代社会において`), and no announcing the structure (`ここで重要なのは`, `注目すべきは`, `以下の3つの観点から`, `ここからが本題です`). *(checked)*
- Bad: `本記事では、割り勘アプリの選び方について解説します。`
- Better: 「海外旅行で外貨が混ざるならwariwari、国内の飲み会だけならWalicaでも足ります。」
- Bad: `割り勘で困った経験がある方も多いのではないでしょうか。`
- Better: 「旅行の最終日、レシートの写真がLINEに流れてきます。」
- Bad: `ここからが本題です。自分は日本語が母語ではありません。`
- Better: 「自分は日本語が母語ではありません。」

**J5. Commit.** No stock false balance either: `人それぞれ`, `一概には言えません`, `メリットもあればデメリットも`.
- Bad: `どのアプリにも一長一短があると言えるでしょう。`
- Better: 「外貨を使うならwariwari、スマホアプリで使いたいならSplitwiseです。」

**J6. Name the thing.** Watch `さまざまな`, `効率的な`, `適切な`, `重要です`, `これにより`. House style: human writers use these words too, so only `さまざまな` and `重要です` are in the checker (--copy).
- Bad: `さまざまな場面で活用でき、精算を効率化します。`
- Better: 「飲み会でも旅行でもシェアハウスの家賃でも、払った人と金額を入れるだけで精算できます。」

**J7. Nothing that turns straight back into English.** No `あなた` in prose copy (an app label like 「あなたの分」 is normal, but prefer 自分 where it fits), no `私たちは` opening sentences, no `〜を提供します` or `〜を可能にします`, no translated idioms (`時間が返ってくる`, `余白が生まれる`, and the dev ones in J18), no buzzwords (`シームレス`, `革新的`, `伴走`, `架け橋`).
- Bad: `あなたのグループの精算をシームレスにします。`
- Better: 「グループの精算を、その場で済ませられます。」
- Bad: `精算の手間がなくなり、時間が返ってきます。`
- Better: 「月末に電卓をたたいて集計しなくて済みます。」

**J8. Don't repeat one predicate.** Three 〜ます in a row is normal. `できます` three times in a row is the tell. Don't fix it by forcing 体言止め onto every line or mixing だ/である into polite copy.
- Bad: `登録なしで参加できます。外貨でも記録できます。画像で共有できます。`
- Better: 「友だちはリンクを開くだけで参加でき、精算が終わったら内容を1枚の画像にしてLINEで送れます。」

**J9. Fewer 読点.** No comma after every particle.
- Bad: `wariwariは、旅行や、飲み会で、立て替えたお金を、精算できます。`
- Better: 「wariwariなら、旅行や飲み会で立て替えたお金をまとめて精算できます。」

**J10. The `〇〇で悩んでいませんか` hook.** The listing opener uses it and stays (approved, U1). Don't open articles, bios or press releases with it. *(checked outside --copy)*
- Bad (note article): `割り勘の計算で困っていませんか？`
- Better: 「旅行の最終日は、だいたい誰かがレシートの写真をLINEに流しはじめます。」

**J11. No contrast setups** (`単なる〜ではなく`, and abstract reframing in general). Same as U8. 「XだけでなくYも」 is ordinary Japanese for "and also", and stays.
- Bad: `単なる割り勘アプリではなく、仲間との新しい習慣です。`
- Better: 「飲み会の帰りに金額を入れておけば、次の日には誰がいくら払うか全員がわかっています。」

**J12. Typography.** Full-width （）、。！？, so no half-width ! or ? after Japanese (`試してみて!`). No `――`. No colon after a predicate before a list (`以下の通りです：`), and no space after a full-width colon. ！ once at most, as house style (it isn't a sign of AI). 「」 for quotes and UI labels, not for emphasis (J22). Half-width digits (¥12,800). A heading names the topic (「外貨の精算」), not a claim (`精算は仕組みで解決できる`). *(checked)*

**J13. Dev articles (Qiita, Zenn, Hatena, note).** First person (自分は, 私は). Give the environment and versions, what failed first, and measured numbers (「p95が2.3秒から340msに」, not `非常に高速`). No put-on casual words to sound human (`正直、`, `ぶっちゃけ`, `爆速`) unless that is how David wrote the draft. No metaphor verbs on abstract subjects (J18). A `まとめ` heading is house style to avoid, not a sign of AI.

**J14. Say what it does, not its spec sheet.** No `〜に対応し、〜も可能です` chains, `〜をサポートします`, `〜を実現します`, `あらゆるシーン`, `複雑な〜をシンプルに`. A plain fact with 対応 passes, as in the approved 「150以上の通貨に対応し、使った日のレートで自動換算」. Strings of Sino-Japanese compounds read as machine-made. *(checked, --copy)*
- Bad: `均等配分（割り勘）・割合・個数・金額指定に対応し、複数通貨の設定も可能です。`
- Better: 「均等のほか、割合・個数・金額でも分けられます。外貨の支出もそのまま入れられます。」
- Bad: `複雑な計算なしで精算をサポートします。`
- Better: 「払った人がその場で入れておけば、最後に誰がいくら払うかが出ます。」

**J15. A Japanese word, not a translated one.** Where Japanese has an everyday word, use it: プレゼント, not `ギフト`. 観光 or レジャー, not `アクティビティ`. 場面, or name the situation, rather than `シーン`. 無料, not `Free`. No English UI patterns either: `wariwari後` for "after wariwari", `1)` numbering, `あなたのグループ` as a screen name. *(checked, warn for the katakana words)*
- Bad: `みんなへのギフトに` / `グループイベントに`
- Better: 「みんなで贈るプレゼントに」 / 「サークルやイベントの集金に」

**J16. Answer, don't echo the heading.** A question heading gets the answer first: はい, いいえ, できます, or the fact. Don't restate the question. This goes for FAQs and tool pages as well as blog posts (section 5).
- Bad: `誰が奢るかは、上のゲームで全員が1台のスマホで20面サイコロを振り、いちばん小さい出目の人が払うことで決まります。`
- Better: 「上のゲームで、全員が1台のスマホで20面サイコロを振ります。いちばん小さい目を出した人が払います。」
- Bad: `必ずしもアカウントを作成する必要はなく、…`
- Better: 「いりません。リンクを開けば、そのままグループに参加できます。」

**J17. One word for one thing, and it's the word on the screen.** Japanese readers match copy to the UI, so rotating synonyms reads as careless or translated. For wariwari, 支出 for an expense in every tile, not `費用` in one and `出費` in the next. Write each katakana word one way (ユーザー, never ユーザ in one place). One name for the product per page: for wariwari, wariwari（ワリワリ） on first mention, then wariwari, never `ワリワリ` in running copy.
- Bad: `旅の出費をカテゴリ別に` and `飲み会や食事の費用を記録し` on the same page
- Better: 「旅行の支出をカテゴリ別に」 / 「飲み会や食事の支出を記録して」

**J18. Dev articles: no metaphor verbs on abstract subjects.** `静かに壊れる`, `黙ってスキップする`, `〜側に倒す`, `正本`, and `効く` or `壊れる` said of code rose sharply on Qiita after AI tools arrived. They come from English idioms (fails silently, err on the side of). Literal uses pass (お腹を壊す, 地震で壊れる). *(checked, warn)*
- Bad: `トークンが切れると静かに壊れます。` / `迷ったら残さない側に倒します。`
- Better: 「トークンが切れると、エラーを出さずに空の一覧を返します。」 / 「迷ったら削除します。」

**J19. No chatbot leftovers.** `〜ていただければ、より具体的なアドバイスができます`, `具体的に知りたいことはありますか？`, `結論から申し上げますと、`. None of these belong in copy. *(checked)*
- Bad: `状況を教えていただければ、より具体的な方法をご案内できます。`
- Better: delete the line.

**J20. No staged ポイント.** `ポイントは〜ことです` and `大切なのは〜ことです` announce a sentence instead of saying it (U9). Human writers use them too, so the checker only warns. *(checked, warn)*
- Bad: `ポイントは、支出ごとに「使った日」のレートで円にしていることです。`
- Better: 「wariwariは支出ごとに、使った日のレートで円にしています。」

**J21. No guarantees the reader can't hold you to.** No `〜と失敗しません`, `これさえ押さえれば`, `これ1つで完結`. *(checked)*
- Bad: `アプリを選ぶときは、次の5つを見ておくと失敗しません。`
- Better: 「アプリを選ぶときは、次の5つを見てください。」

**J22. No quotation marks for emphasis.** 「」 is for quotes and UI labels (J12). The same goes for ASCII quotes and 『』 around a keyword. *(checked, --copy, ASCII quotes)*
- Bad: `割り勘は"仕組み"で解決できる。`
- Better: 「払った人がその場で入れておけば、割り勘でもめません。」

**J23. No hollow reassurance rhythm.** `〜しなくていい。〜なくていい。〜でいい。` is landing-page persuasion. A reader's job, not the checker's.
- Bad: `電卓はいらない。集金もしなくていい。リンクを送るだけでいい。`
- Better: 「リンクを送れば、みんなが自分の分を入れてくれます。」

**J24. Mechanical checks.** House style, not signs of AI. *(checked, warn, except the last one)*
- A sentence over 100 characters gets split. In copy, reread anything over 60.
- No double negatives (`使えないわけではない`), no `であると言える`, no two conjunctive が in one sentence.
- No ら抜き in polite copy (`見れます`). A casual dev post David wrote can keep it.
- No full-width digits or letters (`１２人`) and no half-width kana. *(checked, --copy)*
- Not checked on purpose: the number of 読点 (Japanese lists use 、), hedges like かもしれない and と思う (U13 allows one), and `！` or `？` in copy.

## 4. Spanish (Spain)

**S0. Friendly and plain, not office Spanish. (David's call, 2026-11-29)** Write like a person at a small company writing its blog or its app: tú, warm and plain. Nothing that sounds like a bank letter, a contract or a call centre. Spain Spanish only (es-ES): nothing Latin American in words, grammar or examples. Style guides (RAE, FundéuRAE, Microsoft's es-ES guide) are used only for mechanical checks and for what is correct in Spain, such as the present perfect (S21), never to make copy more formal.

**S1. How a 25 to 35 year old in Spain talks. [D]** tú, short sentences, everyday words (dividir la cuenta, pagar a medias, Bizum, quién le debe a quién). No dated idioms like "a escote", no calques of English. Not "escote", "splitear" or "departamento". *(checked)*

**S1b. Pick tú or vosotros and keep it. (native-reader finding, 2026-11-29)** Don't start with a tú imperative and end with vosotros.
- Bad: `Reparte cada gasto como queráis.`
- Better: "Reparte los gastos como quieras." "Cada gasto" for "each expense" sounds translated; say "los gastos". "A medias" is between two people; for a group say "a partes iguales".

A switch is natural when the person you're talking to really changes: "Añade a los jugadores y pasaos el móvil" has one person typing and then the group passing the phone.

**S2. Spain words, not Latin American ones.** móvil, ordenador, coste, piso, alquiler, facturas, billete, ticket (for shop and restaurant receipts), compañeros de piso, vosotros for a group. Not `celular`, `computadora`, `costo`, `departamento`, `renta` (in Spain "la renta" is income tax), `servicios` for bills, `ustedes` for friends, `video` ("vídeo"), `reporte` ("informe"). *(checked)*
- Bad: `Descarga la app en tu celular o computadora.` (LatAm words, and there is no app to download)
- Better: "Funciona en el navegador del móvil o del ordenador."
- Bad: `Dividan la renta entre ustedes.`
- Better: "Dividid el alquiler entre todos."

**S3. No generic opener.**
- Bad: `En el mundo actual, organizar los gastos compartidos es clave.`
- Better: "Cuatro amigos, una casa rural y nadie se acuerda de quién pagó la compra."

**S4. Say it, don't announce it.** *(checked: `cabe destacar` with --copy, since it is standard in press prose)*
- Bad: `Cabe destacar que la app es gratis.`
- Better: "Es gratis y no tiene anuncios."

**S5. No closer that sums up** (`En resumen`, `En definitiva`). Stop, or end on the next step. `**En resumen:**` as a label that opens a section is a translated TL;DR: use "Lo básico:" or no label.
- Better: "Crea el grupo y pasa el enlace."

**S6. No contrast setups.** The Spanish knock-down is `No es X, es Y`, `No se trata de X, sino de Y` and `es más que una app`. Additive `no solo... sino también` is ordinary Spanish: cut it in copy when the second half is abstract, not in articles. *(checked: the knock-down in every file, "no solo" with --copy)*
- Bad: `No es una calculadora, es tu tranquilidad.`
- Bad: `No solo divide gastos, sino que también cuida tus amistades.`
- Bad: `Sin registros. Sin descargas. Solo un enlace.`
- Better: "Tus amigos entran con un enlace, sin crearse una cuenta."

**S7. No calques.** Real calques of English: `soporta 150 monedas`, `amigable`, `simplemente añade`, `en un solo lugar`, `hacer sentido`, `enfrentar un desafío`, `al final del día` (figurative), `sin preguntas` (no questions asked), `a lo largo del tiempo`, `regalos grupales`, `actualizar un gasto`, `definitivamente vale la pena`, `es por ello que`, `funge como`. Possessives copied from English: one "tu" where the owner matters, not one on every noun. *(checked, partly warn)*
- Bad: `Tus amigos pueden ver tus gastos en tu grupo.`
- Better: "Tus amigos ven todos los gastos del grupo."
- Bad: `Soporta más de 150 monedas.`
- Better: "Funciona con más de 150 monedas."

Some phrases aren't calques but brochure or office Spanish, which sounds stiff in copy: `te permite` + infinitive, `a través de`, `por parte de`, `con el fin de`, `en relación con`, `cuenta con`, `se posiciona como`. They are correct and common in human Spanish, so the checker only warns (`te permite` fails with --copy). In copy, say what the person does, and "tiene" or "funciona con" where it will do.
- Bad: `wariwari te permite dividir gastos entre amigos.`
- Better: "Con wariwari divides los gastos entre todos."
- Bad: `Se unen a través de un enlace con el fin de añadir gastos.`
- Better: "Entran con un enlace y apuntan lo que han pagado."

**S8. No stock marketing phrases or hype.** `Olvídate de`, `Di adiós a`, `¡Así de fácil!`, `sin dolores de cabeza`, `de forma rápida y sencilla`, `en cuestión de segundos`, `descubre`, `al siguiente nivel`, `innovador`, `tu mejor aliado`, `la solución perfecta`, `todo lo que necesitas`, `pensado para ti`, `toma el control`, and CTAs like `¿A qué esperas?`, `¡No te lo pierdas!`, `Únete hoy`. The native idiom is "quebraderos de cabeza"; `dolores de cabeza` is the calque. *(checked, partly --copy)*
- Bad: `Olvídate de las hojas de cálculo y divide gastos de forma rápida y sencilla.`
- Better: "Apuntas los gastos según pagas y al final ves quién le debe a quién."

**S9. Everyday verbs, few connectors.** "usar", not `utilizar`. "hacer", not `llevar a cabo`. The plain verb, not `realizar` ("paga", not `realiza el pago`). "pedir", not `solicitar` or `requerir`. "dar", not `proporcionar`. "querer", not `desear`. "sobre", not `acerca de`. "Gestionar gastos" is fine as a search term in a heading. For the act, say "apuntar un gasto". Skip `Asimismo` ("además" or "también"), `Por ende`, `En este sentido`. *(checked: `por ende` fails, the formal words with --copy, `utilizar` and `realizar` warn)*

**S10. No gerund of consequence.** A gerund after a comma is normal Spanish. The tell is a gerund that adds a later result or a benefit (`evitando`, `permitiendo`, `facilitando`, `garantizando`, `ofreciendo`). *(checked, --copy)*
- Bad: `Se convierte cada gasto a la moneda del grupo, evitando confusiones.`
- Better: "Los gastos se pasan a la moneda del grupo, así nadie se lía con el cambio."

**S11. Active or se, not ser + participle + por.** "Se reparte" and "se comparte con un enlace" are the native passive. *(checked, style warning)*
- Bad: `Los gastos son divididos automáticamente por la app.`
- Better: "La app reparte los gastos sola." / "Los gastos se reparten solos."

**S12. The real number, not `diversos` or `múltiples`.**
- Better: "cuatro formas de dividir"

**S13. Typography.** Sentence case in headings and titles: that is the RAE norm, and Title Case is the clearest sign of English. Always the opening ¿ and ¡. No comma before "y" in a simple list (it is right between clauses with different subjects). Prefixes join the word: "multimoneda", "superfácil". "solo" and "guion" take no accent. A space before % and € ("25 %", "5 €"), 24-hour times ("a las 20:00"), lowercase months and days. "Más de 150 monedas", not `150+ monedas`. Numbers 3,5. Prices 5,99 € (pricing page only, U6). *(checked: Title Case and accents warn, the rest fail)*

House style where we differ from the RAE: straight quotes [D], also in place of «» (the RAE prefers «»), and thousands with a dot, "1.000 €" and "65.180" (the RAE recommends "1000 €" and "65 180").
- Bad: `## Cómo Dividir Gastos En Un Viaje`
- Better: "## Cómo dividir gastos en un viaje"

**S14. Spain words in the interface too.** Buttons and messages follow S2. "añadir", not `agregar`. "Escribe" or "introduce", not `ingresa`: in Spain "ingresar" means paying money into an account, which confuses people in a money app. "gasto" or "movimiento", not `transacción`. "copia de seguridad", not `respaldar`. Use one verb for one action across the whole site. *(checked: `ingresa` + object and `respaldar` fail, `agregar` and `transacción` warn)*
- Bad: `Ingresa el código y agrega tu primera transacción.`
- Better: "Escribe el código y añade tu primer gasto."

**S15. Interface and marketing strings in Spanish, not English in Spanish words.** Labels translated word for word from English (`Únete`, `Conoce a`, `Haz más con`, `Obtener`, `promueve a otro administrador`, `reclama tu miembro`, `Hecho con cuidado`) are what a Spaniard spots first. Test: would a Spanish-made app say it on its button? *(partly checked)*
- Bad: `Conoce a Wally, el kiwi detrás de wariwari.`
- Better: "Este es Wally, el kiwi de wariwari."
- Bad: `Obtener Pro` / `Haz más con Pro`
- Better: "Hazte Pro"

**S16. One person writes yo, or names the app. No "nosotros".** In Spanish the corporate plural hides in the verb, so U7's ban on "nuestro equipo" misses `la hacemos`, `te devolvemos` and `no vendemos`. Write as the maker ("la hago yo", "te devuelvo el importe") or with the app as subject ("wariwari no vende tus datos"). Legal pages keep their own register, and UI messages where the app speaks follow the project's voice file.
- Bad: `wariwari la hacemos nosotros.` / `No vendemos tus datos.`
- Better: "wariwari la hago yo, David." / "wariwari no vende tus datos."

**S17. No staged questions, reader-mind tags or proverbs.** Cut `¿El resultado?`, `¿La clave?`, `¿Te suena?`, `Todos hemos estado ahí`, `Imagina...`, `Y eso no es todo`, `Te cuento un secreto` and `Aquí tienes`. Headings like `Cosas que quizá te preguntes` are the same move. In bill-splitting copy, models reach for `Cuentas claras, amistades largas` (or `...y el chocolate espeso`): never end on it. A colon that explains is native ("No vino: estaba malo"). A colon that unveils a punchline is the tell. *(checked, partly --copy)*
- Bad: `¿El resultado? Cuentas claras, amistades largas.`
- Better: "Al final ves quién le debe a quién y marcas cada pago cuando llega."

**S18. No stock pairs.** Spanish models pair adjectives (`rápida y sencilla`, `fácil e intuitiva`, `cómoda y segura`). In Spanish that pair is U11's forced triad. Replace it with the one concrete fact. *(checked, --copy)*
- Bad: `Una app rápida y sencilla para dividir gastos.`
- Better: "Una app para dividir gastos que tus amigos abren con un enlace."

**S19. Short means one idea, not chopped.** S1's "short sentences" means no nested clauses. It doesn't mean a full stop every four words. Spanish joins two actions with "y", "que", "así que" or "porque". A run of tiny sentences reads as machine Spanish.
- Bad: `Crea un grupo. Pasa el enlace. Apunta los gastos. Listo.`
- Better: "Creas un grupo, pasas el enlace y cada uno apunta lo que paga."

**S20. No "Esto + verbo" link and no helper phrasing.** `Esto permite`, `Esto significa que`, `te ayuda a` and `hace más fácil` are the Spanish E9 and "can help you". Join the thought to the sentence before, or say what happens. *(checked, --copy)*
- Bad: `wariwari te ayuda a dividir gastos. Esto significa que nadie paga de más.`
- Better: "Con wariwari divides los gastos y nadie acaba poniendo de más."

**S21. The recent past in the present perfect.** In Spain something that has just happened takes "he/has/ha + participio": "Te hemos enviado un código", "Has salido del grupo", "lo que has añadido". The simple preterite for a fresh action (`Te enviamos un código`, `Dejaste este grupo`, `lo que añadiste`) is the Latin American norm. A dated or finished past keeps the preterite ("Pagaste la cena el sábado"). Microsoft's es-ES guide gives the rule. *(checked, style warning: it needs a human read)*
- Bad: `Enviamos un código a tu correo. Si no lo recibiste, revisa el spam.`
- Better: "Te hemos enviado un código. Si no te ha llegado, mira en el spam."

**S22. Mechanical checks.** House style, not signs of AI. No voseo (`podés`, `querés`, `probá`), no `sólo` or `éste` with an accent, no English-style hyphen after a prefix (`multi-moneda`), no plural -s on acronyms ("los PC", "las API"), and no two sentences in a row that open with the same connector (`Además, ... Además, ...`). *(checked: voseo fails, the rest warn)*

## 5. Per copy type

**Directory listing, long description. [D]** Intro (the feeling), ✓ items from the landing page, warm close. Each ✓ is one feature in plain words. No price. Follow the project's must-mention and claim rules, and reuse the brand file's approved copy before writing anything new. <!-- slop-ok -->
- Bad: `✓ Seamless, intuitive experience`
- Better: "✓ Friends join with a link, no account or app needed"

**One-liner, short description, tagline.** The first words say what it is (bill splitting app, 割り勘アプリ, app para dividir gastos). Then who it's for and one thing that sets it apart.
- Bad: `Fast. Simple. Fair.`
- Better: "Free bill splitting app for trips, dinners and rent. Friends join with a link, no sign-up needed."
- In Japanese, 体言止め is native in taglines. The tell is a noun-ending metaphor (`余裕は最強の美容液。`).

**Social bio.** Plain facts plus the human line ("Made by one dev in Japan"). No hashtag stacks, no emoji row. No startup-bio words: `on a mission to`, `passionate about`, `at the intersection of`.

**Press release.** First paragraph: who, what, when, where, with a real date. Quotes from David are words he approved. Check every fact against the project's brand file. No `Meet wariwari, your new...` intro: open with "wariwari is a free bill splitting app...". No `We're thrilled to announce`, no `the future looks bright` ending. End on facts, the founder line and contact details. In Japanese the standard set phrases (お問い合わせ先, 本件に関するお問い合わせ) are fine.

**Blog post, guide.** Follow the project's writer brief if it has one. Answer in the first 40 words (about 80 to 120 characters in Japanese), one idea per paragraph, honest trade-offs. No recap section. The voice is a friend who has used all the apps: prices, dates, what each screen shows.
- The first sentence under a heading doesn't restate it (J16 extends this to FAQs and tool pages). Bad: `## Pricing` then `Pricing is the first thing to compare.` (or `外貨の精算について見ていきます。`). Better: "Splitwise Pro costs [price] a year (splitwise.com, Nov 2026)."
- Write about the subject, not the page: no `This guide compares...`, `the table below shows`, `everything you need to know`, and no account of how the research was done. A caveat that changes what the reader does stays.
- Headings name what the section holds (U18, J12).
- Bullets for items the reader compares, prose for an argument. Reasons joined by "because" or "so" stay in a sentence. The ✓ list in listings is separate (U17).
- One caveat per article: one dated line ("Prices checked in November 2026"), not a disclaimer under every section.

**Dev article.** What you built and why, the stack and versions, what broke, real numbers, code. See J13. Hatena and note can be personal. Qiita and Zenn want steps and evidence.

**Email, reply.** Lead with the ask. Don't restate what the other person wrote or already knows. One fact they lack, one link they need.
- Bad: an email to a directory editor that repeats their submission rules before asking for the listing.
- Better: "Could you list wariwari under bill splitting? The details are below."

## 6. Before handing in

1. Read it out loud. Does it sound like a friend recommending the product? [D]
2. Run the checker (`--copy` for listings and bios, `--final` on the version you hand in). Fix every fail. Read the warnings.
3. Every fact is in the project's brand file or a dated source. Nothing invented, no cute made-up detail. (U3)
4. The opening starts from a real moment and doesn't narrow the product to one use. (U1, U2)
5. No contrast setup, no announcement, no staged question, no recap, no sentence built from a three-item list. (U8 to U11b)
6. No small word repeated: "just", だけ, "solo", できます. (U14, J8)
7. Did a fix add a new tell: semicolon, fragments, forced variety, a saying, forced bluntness or a made-up detail? (U15)
8. Language: written in that language, not translated. Japanese has no あなた outside UI labels and no space between Japanese and Latin text. Spanish uses Spain words in copy and buttons, tú, and the present perfect for a recent past. (U20, J0b, J7, S2, S14, S21)
9. Content: no price, the project's must-mention features and claim rules, who makes it. (U5 to U7)
10. Format fits the platform: no markdown in plain fields, ¿ ¡ in Spanish, full-width punctuation in Japanese.
11. When revising approved copy, did any sentence change that no rule required?

Then a second reader checks it: a fresh agent (or David) who gets only the text and the question "which lines would a native reader say sound translated or written by AI?"

Sources: blader/humanizer, hardikpandya/stop-slop, petergyang/no-ai-slop, miqdadbadjuber/anti-slop, conorbronsdon/avoid-ai-writing, EveryInc compound-engineering (ce-noslop), iKora128/stop-ai-slop-jp, textlint-ja/textlint-rule-preset-ai-writing, epoko77-ai/im-not-ai, Nanako0129/sepia, manavmishra/zeroslop, ehmo/slopkit (slopbeth) (MIT; ideas adapted, wording ours), and theclaymethod/unslop and woerndl/unsloppify (ideas only, no license). English style guides (2026-11-29): Mailchimp Content Style Guide, GOV.UK style guide, Google developer documentation style guide, Microsoft Writing Style Guide (English), Apple Style Guide, Shopify Polaris, Atlassian design system, and the Vale, proselint, write-good and alex rule sets (ideas adapted, wording ours). Japanese (2026-11-29): 逆瀬川ちゃん's count of Qiita before and after AI, 大賀愛一郎 (yomiyasu), 林・相澤 and 関ほか (言語処理学会 2026, 大学入試研究ジャーナル), Wang et al. 2025, 飯田一史, 中山順司, 上村菜穂, Tachibanna, もとやま, はりまな, 永野ヨウ, hibara428. Mechanical checks only: JTF日本語標準スタイルガイド, 公用文作成の考え方 and the textlint-ja presets. Spain Spanish (2026-11-29): Prodigioso Volcán, Víctor Millán (Escribe PRO), Oihan Iturbide (Next Door Publishers), Eva R. de Luis (Genbeta), Irene Lozano (elDiario.es), Karelia Vázquez on the Complutense study (El País), Maldita.es, the RAEL 2024 corpus study, Giammatteo and Carranza (UBA), Tena Arceo (UAB), and Público quoting UniCo. Mechanical checks and what is correct in Spain only: the Microsoft Spanish (Spain) Localization Style Guide, the RAE and ASALE Libro de estilo and Diccionario panhispánico de dudas, and FundéuRAE. LanguageTool's Spanish rules (LGPL-2.1, ideas only, patterns written fresh).
