-- Rex config migrated from Herdr (~/.config/herdr/config.toml), prefix ctrl+a.

-- ctrl+a starts every sequence below, so press it twice to send ctrl+a to the
-- program in the pane.
rex.bind("ctrl+a>ctrl+a", "pane.send_key", { key = "ctrl+a" })

rex.bind("ctrl+a>shift+p", "session.previous")
rex.bind("ctrl+a>shift+n", "session.next")
rex.bind("ctrl+a>shift+c", "session.new")
rex.bind("ctrl+a>,", "pane.rename")
rex.bind("ctrl+a>shift+tab", "pane.focus_previous")
rex.bind("ctrl+a>tab", "pane.focus_next")
rex.bind("ctrl+a>1", "client.tab.goto", { index = 1 })
rex.bind("ctrl+a>2", "client.tab.goto", { index = 2 })
rex.bind("ctrl+a>3", "client.tab.goto", { index = 3 })
rex.bind("ctrl+a>4", "client.tab.goto", { index = 4 })
rex.bind("ctrl+a>5", "client.tab.goto", { index = 5 })
rex.bind("ctrl+a>6", "client.tab.goto", { index = 6 })
rex.bind("ctrl+a>7", "client.tab.goto", { index = 7 })
rex.bind("ctrl+a>8", "client.tab.goto", { index = 8 })
rex.bind("ctrl+a>9", "client.tab.goto", { index = 9 })

-- Herdr resize mode
rex.mode("resize", { exclusive = true })
rex.bind("resize/enter", "client.mode.exit")
rex.bind("resize/escape", "client.mode.exit")
rex.bind("ctrl+a>shift+z", "client.mode.enter", { name = "resize" })
rex.bind("resize/left", "pane.resize", { direction = "left" })
rex.bind("resize/down", "pane.resize", { direction = "down" })
rex.bind("resize/up", "pane.resize", { direction = "up" })
rex.bind("resize/right", "pane.resize", { direction = "right" })

-- Projects: one session per folder, labelled with the folder's name.
-- prefix+t picks a folder and switches to its session, creating it if needed.
local HOME = os.getenv("HOME")
local TERMINAL = "com.superlogical.terminal"
local SHELL = TERMINAL .. ".shell"

-- The Mac app can start with a PATH that omits Homebrew.
local function tool(name)
  for _, bin in ipairs({ "/opt/homebrew/bin/", "/usr/local/bin/" }) do
    local path = bin .. name
    local file = io.open(path, "r")
    if file then
      file:close()
      return path
    end
  end
  return name
end

local function sessions()
  local r, err = rex.call("session.list")
  if r == nil then error(err, 0) end
  return r.sessions or {}
end

local function show_session(id)
  rex.client.queue("session.select", { session_id = id })
end

local function basename(path)
  return path:match("([^/]+)/*$") or path
end

local function lines(argv)
  local r = rex.exec(argv, { timeout = 5 })
  local out = {}
  if r and r.ok then
    for line in r.stdout:gmatch("[^\n]+") do out[#out + 1] = line end
  end
  return out
end

local function project_dirs()
  local dirs, seen = {}, { [HOME] = true, [HOME .. "/workspace"] = true }
  local function add(path)
    if not seen[path] then
      seen[path] = true
      dirs[#dirs + 1] = path
    end
  end
  for _, p in ipairs(lines({ tool("zoxide"), "query", "--list" })) do add(p) end
  local workspace = lines({ "/usr/bin/find", HOME .. "/workspace", "-mindepth", "1",
    "-maxdepth", "1", "-type", "d", "-not", "-name", ".*" })
  table.sort(workspace)
  for _, p in ipairs(workspace) do add(p) end
  return dirs
end

rex.action{
  name = "open_project",
  title = "Open Project…",
  description = "Switch to a folder's session, creating it if needed",
  keywords = "project folder session workspace",
  run = function(ctx, args)
    local open = {}
    for _, s in ipairs(sessions()) do open[s.label] = s.session_id end

    local first, rest = {}, {}
    for _, dir in ipairs(project_dirs()) do
      local name = basename(dir)
      local item = { id = dir, title = name, subtitle = dir:gsub("^" .. HOME, "~"), icon = "folder" }
      if open[name] then
        item.detail = "open"
        first[#first + 1] = item
      else
        rest[#rest + 1] = item
      end
    end
    for _, item in ipairs(rest) do first[#first + 1] = item end

    local dir = rex.ui.pick{ title = "Open project", placeholder = "Filter projects", items = first }
    if dir == nil then return end

    local name = basename(dir)
    if open[name] then return show_session(open[name]) end

    local r, err = rex.call("session.create", {
      label = name,
      -- No window label: an explicit label hides the title that the program sets.
      initial_windows = { {
        layout = rex.layout.block{ flavor = SHELL, options = { cwd = dir } },
      } },
    })
    if r == nil then error(err, 0) end
    show_session(r.session_id)
  end,
}
rex.bind("ctrl+a>t", "open_project")

-- prefix+shift+1..9 (and 0 for 10) jump to a session by its place in the order.
rex.action{
  name = "goto_session",
  title = "Go to Session by Number",
  args = { index = "integer" },
  run = function(ctx, args)
    local s = sessions()[args.index]
    if s then show_session(s.session_id) end
  end,
}
for i = 1, 9 do
  rex.bind("ctrl+a>shift+" .. i, "goto_session", { index = i })
end
rex.bind("ctrl+a>shift+0", "goto_session", { index = 10 })

-- prefix+n/p cycle the tabs (conversations) inside the current project.
rex.bind("ctrl+a>n", "client.tab.next")
rex.bind("ctrl+a>p", "client.tab.previous")
rex.bind("ctrl+a>ctrl+n", "client.tab.next")
rex.bind("ctrl+a>ctrl+p", "client.tab.previous")

-- The folder the program in a terminal is working in. Bash doesn't report it,
-- so read it from the process.
local function block_cwd(block_id)
  if not block_id then return nil end
  local p = rex.block.call(TERMINAL, "process", { block_id = block_id })
  if not p then return nil end
  if p.foreground and p.foreground.cwd then return p.foreground.cwd end
  for _, a in ipairs(p.ancestors or {}) do
    if a.cwd then return a.cwd end
  end
end

-- The server activates a window, but the app keeps its own view.
local function show_window(ctx, window_id)
  rex.client.queue("session.select", { session_id = ctx.session_id, window_id = window_id })
end

-- prefix+c opens a tab in the focused terminal's folder, so it stays in the project.
rex.action{
  name = "tab_here",
  title = "New Tab in This Folder",
  run = function(ctx, args)
    local w, err = rex.session.new_window{
      layout = rex.layout.block{ flavor = SHELL, options = { cwd = block_cwd(ctx.block_id) } },
    }
    if err ~= nil then error(err, 0) end
    show_window(ctx, w.window_id)
  end,
}
rex.bind("ctrl+a>c", "tab_here")

-- Code: one pinned Neovim tab per session, labelled "Code".
-- prefix+e toggles between it and the tab you came from.
-- prefix+o picks a file mentioned in the focused pane's output and opens it there.
local NVIM = tool("nvim")
local CODE = "Code"
local CODE_DIR = HOME .. "/.local/state/rex/code"

local function code_socket(session_id)
  return CODE_DIR .. "/" .. session_id:gsub("^session:", "") .. ".sock"
end

-- The tab each session's Code toggle returns to, kept on disk across reloads.
local function read_sources()
  local f = io.open(CODE_DIR .. "/sources.json", "r")
  if not f then return {} end
  local data = rex.json.decode(f:read("*a") or "")
  f:close()
  return type(data) == "table" and data or {}
end

local function remember_source(session_id, window_id)
  local sources = read_sources()
  sources[session_id] = window_id
  local f = io.open(CODE_DIR .. "/sources.json", "w")
  if f then
    f:write(rex.json.encode(sources))
    f:close()
  end
end

local function repo_root(dir)
  if not dir then return nil end
  local r = rex.exec({ "/bin/sh", "-c", [[
    d=$1
    while [ "$d" != / ]; do
      if [ -e "$d/.jj" ] || [ -e "$d/.git" ]; then echo "$d"; exit 0; fi
      d=$(dirname "$d")
    done
    exit 1]], "sh", dir }, { timeout = 5 })
  if r and r.ok then return (r.stdout:gsub("%s+$", "")) end
  return dir
end

-- The session's windows, the Code window if there is one, and the window holding block_id.
local function code_layout(block_id)
  local view, err = rex.session.view{}
  if view == nil then error(err, 0) end
  local code, current
  for _, w in ipairs(view.windows or {}) do
    if w.label == CODE then code = w end
    for _, layer in ipairs(w.layers or {}) do
      for _, b in ipairs(layer.blocks or {}) do
        if b.block_id == block_id then current = w end
      end
    end
  end
  return view.windows or {}, code, current
end

local function open_code_window(ctx)
  local socket = code_socket(ctx.session_id)
  rex.exec({ "/bin/mkdir", "-p", CODE_DIR })
  rex.exec({ "/bin/rm", "-f", socket })
  local w, err = rex.session.new_window{
    window_label = CODE,
    layout = rex.layout.block{
      flavor = SHELL,
      options = { cwd = repo_root(block_cwd(ctx.block_id)), command = { NVIM, "--listen", socket } },
    },
  }
  if err ~= nil then error(err, 0) end
  return w.window_id
end

-- The Code window's ID and socket, starting Neovim if needed and waiting until it listens.
local function ensure_code(ctx, code)
  local socket = code_socket(ctx.session_id)
  local id = code and code.window_id or open_code_window(ctx)
  rex.exec({ "/bin/sh", "-c", 'for i in $(seq 50); do [ -S "$1" ] && exit 0; sleep 0.1; done', "sh", socket },
    { timeout = 8 })
  return id, socket
end

rex.action{
  name = "code_toggle",
  title = "Code Tab / Back",
  description = "Switch to this project's Neovim tab, or back to where you were",
  keywords = "code editor nvim neovim vim",
  run = function(ctx, args)
    local windows, code, current = code_layout(ctx.block_id)
    if code and current and code.window_id == current.window_id then
      local back = read_sources()[ctx.session_id]
      for _, w in ipairs(windows) do
        if w.window_id == back then return show_window(ctx, back) end
      end
      for _, w in ipairs(windows) do
        if w.label ~= CODE then return show_window(ctx, w.window_id) end
      end
      return
    end
    if current then remember_source(ctx.session_id, current.window_id) end
    show_window(ctx, code and code.window_id or open_code_window(ctx))
  end,
}
rex.bind("ctrl+a>e", "code_toggle")

local function screen_text(block_id)
  local r = rex.block.call(TERMINAL, "format",
    { block_id = block_id, format = "text", trim = true, unwrap = true, max_bytes = 983040 })
  if not r then return "" end
  if r.id and r.total then
    -- Long scrollback: read the most recent part, where the files you care about are.
    local tail = rex.block.call(TERMINAL, "blob_read",
      { block_id = block_id, id = r.id, offset = math.max(0, r.total - 400000) })
    if tail and tail.data then return tail.data end
  end
  return r.content or ""
end

-- A readable text file: not a folder (reading one fails) and not a binary.
local function is_file(path)
  local f = io.open(path, "r")
  if not f then return false end
  local head, err = f:read(512)
  f:close()
  if err then return false end
  return head == nil or not head:find("%z")
end

-- Files named in the text, newest first, as { path, line, col, label }.
local function mentioned_files(text, cwd, root)
  local lines_ = {}
  for line in text:gmatch("[^\n]+") do lines_[#lines_ + 1] = line end
  local found, seen = {}, {}
  for i = #lines_, math.max(1, #lines_ - 3000), -1 do
    for token in lines_[i]:gmatch("[^%s`'\"()%[%]{}<>,;|]+") do
      token = token:gsub("^file://[^/]*", ""):gsub("[.:]+$", "")
      local path, line, col = token:match("^(.-):(%d+):(%d+)$")
      if not path then path, line = token:match("^(.-):(%d+)$") end
      if not path then path, line = token:match("^(.-)#L(%d+)") end
      path = path or token
      if path:find("[/.]") and path:find("%w") and path:sub(1, 5) ~= "/dev/" then
        local candidates
        if path:sub(1, 1) == "/" then
          candidates = { path }
        elseif path:sub(1, 2) == "~/" then
          candidates = { HOME .. path:sub(2) }
        else
          candidates = { (cwd or "") .. "/" .. path, (root or "") .. "/" .. path }
        end
        for _, full in ipairs(candidates) do
          full = full:gsub("/%./", "/")
          local key = full .. ":" .. (line or "")
          if not seen[key] and is_file(full) then
            seen[key] = true
            local shown = full
            if root and full:sub(1, #root + 1) == root .. "/" then shown = full:sub(#root + 2) end
            found[#found + 1] = { path = full, line = tonumber(line), col = tonumber(col),
              label = shown .. (line and (":" .. line) or "") }
            break
          end
        end
      end
      if #found >= 200 then return found end
    end
  end
  return found
end

local function nvim_open(socket, file)
  local escaped = file.path:gsub("'", "''")
  local cmd = "drop " .. "' . fnameescape('" .. escaped .. "') . '"
  local expr = "execute('" .. cmd .. "')"
  if file.line then
    expr = expr .. " . execute('call cursor(" .. file.line .. ", " .. (file.col or 1) .. ")') . execute('normal! zz')"
  end
  local r = rex.exec({ NVIM, "--server", socket, "--remote-expr", expr }, { timeout = 5 })
  if not (r and r.ok) then error("Code: Neovim didn't open the file: " .. ((r and r.stderr) or ""), 0) end
end

rex.action{
  name = "code_open_file",
  title = "Open File from Output in Code",
  description = "Pick a file named in the focused pane and open it in the Code tab",
  keywords = "code editor nvim open file path link",
  run = function(ctx, args)
    local windows, code, current = code_layout(ctx.block_id)
    local cwd = block_cwd(ctx.block_id)
    local root = repo_root(cwd)
    local files = mentioned_files(screen_text(ctx.block_id), cwd, root)
    if #files == 0 then error("Code: no existing files are mentioned in this pane.", 0) end

    local items, by_id = {}, {}
    for i, f in ipairs(files) do
      local id = tostring(i)
      by_id[id] = f
      items[#items + 1] = { id = id, title = f.label, icon = "document" }
    end
    local choice = rex.ui.pick{ title = "Open in Code", placeholder = "Filter files", items = items }
    if choice == nil then return end

    local code_id, socket = ensure_code(ctx, code)
    nvim_open(socket, by_id[choice])
    if current and current.label ~= CODE then remember_source(ctx.session_id, current.window_id) end
    show_window(ctx, code_id)
  end,
}
rex.bind("ctrl+a>o", "code_open_file")

-- Resume yuke after a restart. The yuke plugin "rex" reports `yuke --resume <session id>`.
rex.set("resume.trust.yuke", {
  command = { "yuke", "--resume", rex.match.uuid },
})

-- Runs Lua in the Code Neovim. arg reaches the code as _A.
local function nvim_lua(socket, code, arg)
  local quote = function(s) return "'" .. s:gsub("'", "''") .. "'" end
  local expr = "luaeval(" .. quote("(function() " .. code .. " end)()") .. ", " .. quote(arg or "") .. ")"
  local r = rex.exec({ NVIM, "--server", socket, "--remote-expr", expr }, { timeout = 5 })
  if not (r and r.ok) then error("Code: Neovim didn't respond: " .. ((r and r.stderr) or ""), 0) end
  return r.stdout
end

-- Toggles CodeDiff in the Code Neovim: opens it, switches to it, or back to the files.
local CHANGES_LUA = [[
  local t = _G.rex_code_diff_tab
  if t and vim.api.nvim_tabpage_is_valid(t) then
    if vim.api.nvim_get_current_tabpage() == t then
      vim.api.nvim_set_current_tabpage(vim.api.nvim_list_tabpages()[1])
    else
      vim.api.nvim_set_current_tabpage(t)
    end
    return 'ok'
  end
  if not _G.rex_code_diff_hooked then
    _G.rex_code_diff_hooked = true
    vim.api.nvim_create_autocmd('User', { pattern = 'CodeDiffOpen',
      callback = function(e) _G.rex_code_diff_tab = e.data.tabpage end })
    vim.api.nvim_create_autocmd('User', { pattern = 'CodeDiffClose', callback = function(e)
      if e.data.tabpage == _G.rex_code_diff_tab then _G.rex_code_diff_tab = nil end
    end })
  end
  local base = _A
  vim.schedule(function() vim.cmd('CodeDiff ' .. base) end)
  return 'ok'
]]

-- prefix+r shows the checkout's changes in CodeDiff: against @- in jj, HEAD in Git.
rex.action{
  name = "code_changes",
  title = "Checkout Changes in Code",
  description = "Show this checkout's changes in CodeDiff in the Code tab",
  keywords = "code diff changes review codediff jj git",
  run = function(ctx, args)
    local _, code, current = code_layout(ctx.block_id)
    local root = repo_root(block_cwd(ctx.block_id))
    local git = io.open(root .. "/.git", "r")
    if not git then error("Code: CodeDiff needs a Git-backed checkout (colocated jj or Git).", 0) end
    git:close()
    local base = "HEAD"
    local jj = rex.exec({ tool("jj"), "log", "-r", "@-", "--no-graph", "-T", "commit_id",
      "--ignore-working-copy" }, { cwd = root, timeout = 10 })
    if jj and jj.ok and jj.stdout:match("^%x+$") then base = jj.stdout end
    local code_id, socket = ensure_code(ctx, code)
    nvim_lua(socket, CHANGES_LUA, base)
    if current and current.label ~= CODE then remember_source(ctx.session_id, current.window_id) end
    show_window(ctx, code_id)
  end,
}
rex.bind("ctrl+a>r", "code_changes")
