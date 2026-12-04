/* Konfiguratsiya mashqlari (sandbox, classic script): Dockerfile, nginx.conf va YAML tahlili.
   Foydalanuvchi matni bajarilmaydi — tahlil qilinadi va testlar natijani tekshiradi.
   Global’lar: source, config, dockerfile, nginx; parseDockerfile, parseImage, parseNginx,
   nginxServers, nginxMatch, nginxEffective, parseYaml. */
(function () {
  function confError(kind, line, msg) {
    var e = new Error(kind + ' xatosi' + (line ? ' (' + line + '-qator)' : '') + ': ' + msg)
    e.name = 'ConfigError'; e.confLine = line
    return e
  }

  /* ================= Dockerfile ================= */
  var DF_CMDS = 'FROM RUN CMD LABEL MAINTAINER EXPOSE ENV ADD COPY ENTRYPOINT VOLUME USER WORKDIR ARG ONBUILD STOPSIGNAL HEALTHCHECK SHELL'.split(' ')

  function parseImage(ref) {
    ref = String(ref || '')
    var digest = null, tag = null, name = ref
    var at = name.indexOf('@')
    if (at >= 0) { digest = name.slice(at + 1); name = name.slice(0, at) }
    var slash = name.lastIndexOf('/'), colon = name.lastIndexOf(':')
    if (colon > slash) { tag = name.slice(colon + 1); name = name.slice(0, colon) }
    return { ref: ref, name: name, tag: tag, digest: digest, pinned: !!digest, latest: !digest && (!tag || tag === 'latest') }
  }

  function splitKv(s) {
    // ENV A=1 B="2 3"  |  ENV A 1 (eski shakl)
    var out = {}, m, re = /([A-Za-z_][\w.-]*)=("(?:\\.|[^"])*"|'[^']*'|\S*)/g, any = false
    while ((m = re.exec(s))) { any = true; var v = m[2]; if (/^["']/.test(v)) v = v.slice(1, -1); out[m[1]] = v }
    if (!any) { var p = s.trim().match(/^(\S+)\s+([\s\S]*)$/); if (p) out[p[1]] = p[2] }
    return out
  }

  function parseDockerfile(src) {
    var lines = String(src).replace(/\r\n?/g, '\n').split('\n')
    var ins = [], stages = [], directives = {}, i = 0, header = true, esc = '\\'
    while (i < lines.length) {
      var raw = lines[i], t = raw.trim()
      if (header) {
        var dm = t.match(/^#\s*([a-z]+)\s*=\s*(\S+)\s*$/i)
        if (dm) { directives[dm[1].toLowerCase()] = dm[2]; if (dm[1].toLowerCase() === 'escape') esc = dm[2]; i++; continue }
        header = false
      }
      if (t === '' || t[0] === '#') { i++; continue }
      var start = i + 1, text = raw
      var contRe = new RegExp('\\' + esc + '\\s*$')
      while (contRe.test(text) && i + 1 < lines.length) {
        text = text.replace(contRe, '')
        i++
        if (/^\s*#/.test(lines[i])) { text += ' '; while (i + 1 < lines.length && /^\s*#/.test(lines[i])) i++; if (/^\s*#/.test(lines[i])) break }
        text += '\n' + lines[i]
      }
      i++
      var mm = text.replace(/^\s+/, '').match(/^([A-Za-z]+)(?:\s+([\s\S]*))?$/)
      if (!mm) throw confError('Dockerfile', start, 'ko‘rsatma kutilgan edi: ' + t.slice(0, 40))
      var cmd = mm[1].toUpperCase(), args = (mm[2] || '').trim()
      if (DF_CMDS.indexOf(cmd) < 0) throw confError('Dockerfile', start, 'noma’lum ko‘rsatma ' + mm[1])
      var hd = (cmd === 'RUN' || cmd === 'COPY') && args.match(/<<-?\s*["']?([A-Za-z_][\w]*)["']?/)
      if (hd) {
        var body = []
        while (i < lines.length && lines[i].trim() !== hd[1]) body.push(lines[i++])
        if (i >= lines.length) throw confError('Dockerfile', start, 'heredoc yopilmagan: ' + hd[1])
        i++
        args += '\n' + body.join('\n') + '\n' + hd[1]
      }
      var node = { cmd: cmd, args: args, line: start, flags: {}, stage: stages.length - 1 }
      var rest = args, f
      while ((f = rest.match(/^--([a-z-]+)(?:=(\S+))?\s*/))) {
        var k = f[1], v = f[2] === undefined ? true : f[2]
        if (node.flags[k] === undefined) node.flags[k] = v
        else node.flags[k] = [].concat(node.flags[k], v)
        rest = rest.slice(f[0].length)
      }
      node.value = rest
      if (/^\[/.test(rest)) { try { node.json = JSON.parse(rest) } catch (e) { /* shell shakli */ } }
      if (cmd === 'FROM') {
        var fm = rest.match(/^(\S+)(?:\s+as\s+(\S+))?\s*$/i)
        if (!fm) throw confError('Dockerfile', start, 'FROM image [AS nom] shaklida bo‘lishi kerak')
        var st = { index: stages.length, name: fm[2] ? fm[2].toLowerCase() : null, image: fm[1], ref: parseImage(fm[1]), line: start, instructions: [] }
        st.fromStage = stages.filter(function (s) { return s.name && s.name === fm[1].toLowerCase() })[0] || null
        stages.push(st)
        node.stage = st.index; node.image = fm[1]; node.as = st.name
      } else if (!stages.length && cmd !== 'ARG') {
        throw confError('Dockerfile', start, 'birinchi ko‘rsatma FROM (yoki undan oldin ARG) bo‘lishi kerak')
      }
      if (cmd === 'ENV' || cmd === 'ARG' || cmd === 'LABEL') node.kv = splitKv(rest)
      if (stages.length && node.stage >= 0) stages[node.stage].instructions.push(node)
      ins.push(node)
    }
    if (!stages.length) throw confError('Dockerfile', null, 'FROM ko‘rsatmasi yo‘q')
    var df = { source: src, instructions: ins, stages: stages, directives: directives }
    df.final = stages[stages.length - 1]
    df.stage = function (nameOrIndex) { return typeof nameOrIndex === 'number' ? stages[nameOrIndex] : stages.filter(function (s) { return s.name === String(nameOrIndex).toLowerCase() })[0] }
    df.get = function (cmd, stage) {
      var list = stage === undefined ? ins : (typeof stage === 'object' ? stage : df.stage(stage) || { instructions: [] }).instructions
      return list.filter(function (n) { return n.cmd === cmd.toUpperCase() })
    }
    df.last = function (cmd, stage) { var l = df.get(cmd, stage === undefined ? df.final : stage); return l[l.length - 1] || null }
    df.env = function (stage) {
      var st = stage === undefined ? df.final : (typeof stage === 'object' ? stage : df.stage(stage))
      var out = {}, chain = []
      for (var s = st; s; s = s.fromStage) chain.unshift(s)
      chain.forEach(function (s) { s.instructions.forEach(function (n) { if (n.cmd === 'ENV') Object.assign(out, n.kv) }) })
      return out
    }
    df.user = function (stage) {
      var st = stage === undefined ? df.final : (typeof stage === 'object' ? stage : df.stage(stage))
      for (var s = st; s; s = s.fromStage) { var u = s.instructions.filter(function (n) { return n.cmd === 'USER' }).pop(); if (u) return u.value }
      return null
    }
    return df
  }

  /* ================= nginx ================= */
  // opts.files: { 'snippets/security-headers.conf': '…' } — include’lar shu matnlar bilan almashtiriladi
  function parseNginx(src, opts) {
    var tree = parseNginxRaw(src)
    var files = (opts && opts.files) || window.nginxFiles
    if (files) inlineIncludes(tree, files, 0)
    return decorate(tree)
  }
  function inlineIncludes(block, files, depth) {
    if (depth > 5) return
    for (var k = 0; k < block.length; k++) {
      var d = block[k]
      if (d.name === 'include' && d.args[0]) {
        var key = Object.keys(files).filter(function (f) { return d.args[0] === f || d.args[0].slice(-f.length - 1) === '/' + f })[0]
        if (key) {
          var inner = parseNginxRaw(files[key])
          inlineIncludes(inner, files, depth + 1)
          inner.forEach(function (x) { x.from = key })
          block.splice.apply(block, [k, 1].concat(inner))
          k += inner.length - 1
          continue
        }
      }
      if (d.block) inlineIncludes(d.block, files, depth)
    }
  }
  function parseNginxRaw(src) {
    src = String(src).replace(/\r\n?/g, '\n')
    var i = 0, line = 1, n = src.length
    var root = [], stack = [{ block: root, line: 0 }], cur = null
    function word() {
      var c = src[i], start = i, out = ''
      if (c === '"' || c === "'") {
        i++
        while (i < n && src[i] !== c) { if (src[i] === '\\' && i + 1 < n) { out += src[i + 1]; i += 2; continue } if (src[i] === '\n') line++; out += src[i++] }
        if (i >= n) throw confError('nginx', line, 'qo‘shtirnoq yopilmagan')
        i++
        return out
      }
      while (i < n && !/[\s;{}#]/.test(src[i])) {
        if (src[i] === '$' && src[i + 1] === '{') { var e = src.indexOf('}', i); out += src.slice(i, e + 1); i = e + 1; continue }
        out += src[i++]
      }
      return out
    }
    while (i < n) {
      var c = src[i]
      if (c === '\n') { line++; i++; continue }
      if (/\s/.test(c)) { i++; continue }
      if (c === '#') { while (i < n && src[i] !== '\n') i++; continue }
      if (c === ';') {
        if (!cur) throw confError('nginx', line, 'ortiqcha “;”')
        stack[stack.length - 1].block.push(cur); cur = null; i++; continue
      }
      if (c === '{') {
        if (!cur) throw confError('nginx', line, '“{” oldidan direktiva nomi yo‘q')
        cur.block = []
        stack[stack.length - 1].block.push(cur)
        stack.push({ block: cur.block, line: line, node: cur })
        cur = null; i++; continue
      }
      if (c === '}') {
        if (cur) throw confError('nginx', cur.line, '“' + cur.name + '” direktivasidan keyin “;” yo‘q')
        if (stack.length === 1) throw confError('nginx', line, 'ortiqcha “}”')
        stack.pop(); i++; continue
      }
      var w = word()
      if (!cur) cur = { name: w, args: [], line: line }
      else cur.args.push(w)
    }
    if (cur) throw confError('nginx', cur.line, '“' + cur.name + '” direktivasidan keyin “;” yo‘q')
    if (stack.length > 1) throw confError('nginx', stack[stack.length - 1].line, '“{” yopilmagan (“}” yetishmaydi)')
    return root
  }
  function decorate(block) {
    block.all = function (name) {
      var out = []
      ;(function walk(b) { b.forEach(function (d) { if (d.name === name) out.push(d); if (d.block) walk(d.block) }) })(block)
      return out
    }
    block.get = function (name) { return block.filter(function (d) { return d.name === name }) }
    block.first = function (name) { return block.get(name)[0] || null }
    block.forEach(function (d) { if (d.block) decorate(d.block) })
    return block
  }

  // http {} ichidagi yoki yuqori darajadagi server bloklari
  function nginxServers(tree) {
    var http = tree.first ? tree.first('http') : null
    var list = (http ? http.block : tree).filter(function (d) { return d.name === 'server' })
    return list
  }
  function pickServer(tree, host, port) {
    var servers = nginxServers(tree)
    if (!servers.length) return null
    var byPort = servers.filter(function (s) {
      var ls = s.block.get('listen')
      if (!port) return true
      if (!ls.length) return port === 80
      return ls.some(function (l) { return String(l.args[0]).split(':').pop() === String(port) })
    })
    if (!byPort.length) byPort = servers
    if (host) {
      var exact = byPort.filter(function (s) { return s.block.get('server_name').some(function (d) { return d.args.indexOf(host) >= 0 }) })[0]
      if (exact) return exact
      var wild = byPort.filter(function (s) {
        return s.block.get('server_name').some(function (d) { return d.args.some(function (a) { return a[0] === '*' && host.slice(-(a.length - 1)) === a.slice(1) || (a[0] === '.' && (host === a.slice(1) || host.slice(-a.length) === a)) }) })
      })[0]
      if (wild) return wild
    }
    var def = byPort.filter(function (s) { return s.block.get('listen').some(function (l) { return l.args.indexOf('default_server') >= 0 }) })[0]
    return def || byPort[0]
  }

  function locInfo(d) {
    var a = d.args, mod = '', pat = a[0]
    if (['=', '~', '~*', '^~'].indexOf(a[0]) >= 0) { mod = a[0]; pat = a[1] }
    else if (/^(=|~\*|~|\^~)(.+)/.test(a[0] || '')) { var m = a[0].match(/^(=|~\*|~|\^~)(.+)/); mod = m[1]; pat = m[2] }
    return { node: d, modifier: mod, pattern: pat }
  }
  function matchIn(block, uri) {
    var locs = block.filter(function (d) { return d.name === 'location' }).map(locInfo).filter(function (l) { return l.pattern && l.pattern[0] !== '@' })
    var exact = locs.filter(function (l) { return l.modifier === '=' && l.pattern === uri })[0]
    if (exact) return exact
    var best = null
    locs.forEach(function (l) { if ((l.modifier === '' || l.modifier === '^~') && uri.indexOf(l.pattern) === 0 && (!best || l.pattern.length > best.pattern.length)) best = l })
    var inner = best && best.node.block ? matchIn(best.node.block, uri) : null
    if (inner) inner.parent = inner.parent || best
    if (inner && inner.modifier !== '') return inner          // ichki exact / regex / ^~
    if (!best || best.modifier !== '^~') {
      for (var k = 0; k < locs.length; k++) {
        var l = locs[k]
        if (l.modifier !== '~' && l.modifier !== '~*') continue
        var re
        try { re = new RegExp(l.pattern, l.modifier === '~*' ? 'i' : '') } catch (e) { throw confError('nginx', l.node.line, 'noto‘g‘ri regex: ' + l.pattern) }
        if (re.test(uri)) return l
      }
    }
    return inner || best
  }
  // so‘rov qaysi location’ga tushadi: { location, modifier, pattern, server } yoki null
  function nginxMatch(tree, uri, opts) {
    opts = opts || {}
    var server = tree && tree.name === 'server' ? tree : pickServer(tree, opts.host, opts.port)
    if (!server) return null
    var path = String(uri).split('?')[0]
    var m = matchIn(server.block, path)
    if (!m) return { server: server, location: null, modifier: null, pattern: null }
    return { server: server, location: m.node, modifier: m.modifier, pattern: m.pattern, parent: m.parent ? m.parent.node : null }
  }

  // massiv direktivalar (add_header, proxy_set_header …) faqat joriy darajada bittasi ham bo‘lmasa meros olinadi
  var ARRAY_DIRS = { add_header: 1, proxy_set_header: 1, expires: 0 }
  function nginxEffective(tree, uri, opts) {
    var m = nginxMatch(tree, uri, opts)
    if (!m) return null
    var http = tree.first ? tree.first('http') : null
    var levels = []
    if (http) levels.push(http.block)
    else if (tree.filter) levels.push(tree.filter(function (d) { return d.name !== 'server' && !d.block }))
    levels.push(m.server.block)
    if (m.parent) levels.push(m.parent.block)
    if (m.location && m.location.block) levels.push(m.location.block)
    function arr(name) {
      var res = []
      levels.forEach(function (b) { var here = b.filter(function (d) { return d.name === name }); if (here.length) res = here })
      return res
    }
    function one(name) {
      var res = null
      levels.forEach(function (b) { b.forEach(function (d) { if (d.name === name) res = d }) })
      return res
    }
    // add_header: standart meros — joriy darajada add_header bo‘lmasagina; nginx 1.29.3+ add_header_inherit on|off|merge
    var hdr = [], mode = 'on'
    levels.forEach(function (b) {
      var m = b.filter(function (d) { return d.name === 'add_header_inherit' }).pop()
      if (m) mode = m.args[0]
      var here = b.filter(function (d) { return d.name === 'add_header' })
      if (mode === 'merge') hdr = here.concat(hdr)
      else if (mode === 'off') hdr = here
      else if (here.length) hdr = here
    })
    var headers = hdr.map(function (d) { return { name: d.args[0], value: d.args[1], always: d.args.indexOf('always') >= 2 } })
    return {
      server: m.server, location: m.location, modifier: m.modifier, pattern: m.pattern,
      headers: headers,
      header: function (name) { var h = headers.filter(function (x) { return x.name.toLowerCase() === String(name).toLowerCase() })[0]; return h ? h.value : null },
      proxyHeaders: arr('proxy_set_header').map(function (d) { return { name: d.args[0], value: d.args[1] } }),
      directive: function (name) { return ARRAY_DIRS[name] ? arr(name) : one(name) },
      args: function (name) { var d = one(name); return d ? d.args : null },
    }
  }

  /* ================= YAML ================= */
  function parseYaml(src) {
    if (!window.YAML) throw new Error('YAML kutubxonasi yuklanmagan')
    try { return window.YAML.parse(String(src)) } catch (e) {
      var line = e.mark && e.mark.line != null ? e.mark.line + 1 : null
      throw confError('YAML', line, e.reason || e.message)
    }
  }

  /* ================= Markdown (+ YAML frontmatter) ================= */
  // SKILL.md, CLAUDE.md, subagent va output style fayllari: frontmatter, sarlavhalar, kod bloklari, havolalar
  function parseMd(src) {
    src = String(src).replace(/\r\n?/g, '\n')
    var lines = src.split('\n'), fm = null, fmRaw = null, start = 0
    if (lines[0] === '---') {
      var end = lines.indexOf('---', 1)
      if (end < 0) throw confError('Frontmatter', 1, 'yopuvchi `---` qatori topilmadi')
      fmRaw = lines.slice(1, end).join('\n')
      if (!window.YAML) throw new Error('YAML kutubxonasi yuklanmagan')
      try { fm = window.YAML.parse(fmRaw) || {} } catch (e) {
        var ln = e.mark && e.mark.line != null ? e.mark.line + 2 : null
        throw confError('Frontmatter YAML', ln, e.reason || e.message)
      }
      if (fm === null || typeof fm !== 'object' || Array.isArray(fm)) throw confError('Frontmatter', 2, 'kalit: qiymat juftliklari bo‘lishi kerak')
      start = end + 1
    }
    var body = lines.slice(start).join('\n'), headings = [], blocks = [], links = [], imports = [], inCode = null, buf = []
    for (var i = start; i < lines.length; i++) {
      var l = lines[i], f = l.match(/^\s*(```+|~~~+)\s*([\w+-]*)/)
      if (inCode) {
        if (f && f[1][0] === inCode.fence[0] && f[1].length >= inCode.fence.length && !f[2]) { inCode.code = buf.join('\n'); blocks.push(inCode); inCode = null; buf = [] } else buf.push(l)
        continue
      }
      if (f) { inCode = { lang: f[2] || '', line: i + 1, fence: f[1] }; continue }
      var h = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/)
      if (h) headings.push({ level: h[1].length, text: h[2], line: i + 1 })
      var re = /\[([^\]]*)\]\(([^)\s]+)\)/g, m
      while ((m = re.exec(l))) links.push({ text: m[1], href: m[2], line: i + 1 })
      var im = /(^|\s)@([\w~.\/-]+[\w\/-])/g
      while ((m = im.exec(l))) if (!/^[\w.-]+@/.test(l.slice(Math.max(0, m.index - 20), m.index + 1))) imports.push({ path: m[2], line: i + 1 })
    }
    if (inCode) { inCode.code = buf.join('\n'); blocks.push(inCode) }
    var section = function (title) {
      var i = headings.findIndex(function (x) { return typeof title === 'string' ? x.text.toLowerCase() === title.toLowerCase() : title.test(x.text) })
      if (i < 0) return null
      var hd = headings[i], next = headings.slice(i + 1).find(function (x) { return x.level <= hd.level })
      return lines.slice(hd.line, next ? next.line - 1 : lines.length).join('\n').trim()
    }
    return {
      frontmatter: fm, fmRaw: fmRaw, body: body, bodyStart: start + 1,
      lines: lines, lineCount: lines.length, bodyLines: lines.length - start,
      headings: headings, codeBlocks: blocks, links: links, imports: imports, section: section,
      words: (body.match(/[\p{L}\p{N}_'’‘-]+/gu) || []).length,
    }
  }

  /* ================= JSON (qator raqami bilan xato) ================= */
  function parseJson(src) {
    src = String(src)
    try { return JSON.parse(src) } catch (e) {
      var m = /position (\d+)/.exec(e.message), line = null
      if (m) line = src.slice(0, Number(m[1])).split('\n').length
      else if ((m = /line (\d+)/.exec(e.message))) line = Number(m[1])
      throw confError('JSON', line, e.message.replace(/^JSON\.parse: /, ''))
    }
  }

  /* ================= ishga tushirish ================= */
  window.__confRun = function (lang) {
    var src = window.source = (window.__data && window.__data.source) || ''
    if (!src.trim()) { console.warn('Fayl bo‘sh'); return }
    if (lang === 'dockerfile') {
      var df = window.dockerfile = window.config = parseDockerfile(src)
      console.log(df.instructions.length + ' ta ko‘rsatma, ' + df.stages.length + ' ta bosqich: ' + df.stages.map(function (s) { return (s.name || '#' + s.index) + ' (' + s.image + ')' }).join(' → '))
      var u = df.user()
      console.log('Yakuniy image: ' + df.final.image + ' · USER: ' + (u || 'root (berilmagan)') + ' · CMD: ' + ((df.last('CMD') || df.last('ENTRYPOINT') || { value: '—' }).value))
    } else if (lang === 'nginx') {
      var tree = window.nginx = window.config = parseNginx(src)
      var servers = nginxServers(tree)
      console.log(servers.length + ' ta server bloki')
      servers.forEach(function (s) {
        var names = s.block.get('server_name').map(function (d) { return d.args.join(' ') }).join(' ') || '_'
        var listen = s.block.get('listen').map(function (d) { return d.args.join(' ') }).join(', ') || '80'
        var locs = s.block.all('location').map(function (d) { return d.args.join(' ') })
        console.log('server ' + names + ' · listen ' + listen + (locs.length ? ' · location: ' + locs.join(' | ') : ''))
      })
    } else if (lang === 'yaml') {
      window.config = parseYaml(src)
      console.log(window.config)
    } else if (lang === 'md') {
      var d = window.md = window.doc = window.config = parseMd(src)
      if (d.frontmatter) console.log('Frontmatter:', d.frontmatter)
      console.log(d.lineCount + ' qator · ' + d.headings.length + ' sarlavha · ' + d.codeBlocks.length + ' kod bloki' + (d.headings.length ? ' · ' + d.headings.map(function (h) { return '#'.repeat(h.level) + ' ' + h.text }).slice(0, 8).join(' | ') : ''))
    } else if (lang === 'json') {
      window.json = window.config = parseJson(src)
      console.log(window.json)
    }
  }

  window.parseDockerfile = parseDockerfile
  window.parseImage = parseImage
  window.parseNginx = parseNginx
  window.nginxServers = nginxServers
  window.nginxMatch = nginxMatch
  window.nginxEffective = nginxEffective
  window.parseYaml = parseYaml
  window.parseMd = parseMd
  window.parseJson = parseJson
})()
