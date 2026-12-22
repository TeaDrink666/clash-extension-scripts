// FlClash / Bettbox 版本：各机场统一为十个代理组。
// 默认启用 Fake-IP DNS 和 IPv6，客户端覆写可能改变最终生效值。
function main(config, profileName) {
  const names = ['手动选择', '优选自动', '优选自动-JP&SG', '低倍率优选自动', '低倍率优选自动-JP&SG', 'Gemini', 'AI', 'AI中转站', '剔除节点', '负载均衡'];
  const [manualName, preferredName, jpSgName, lowRateName, lowRateJpSgName, geminiName, aiName, relayName, excludedName, loadBalanceName] = names;
  const preferredGroups = [preferredName, jpSgName, lowRateName, lowRateJpSgName];
  const url = 'https://www.gstatic.com/generate_204';
  const region = [
    '香港|澳门|澳門|台湾|台灣|臺灣|台北|臺北|高雄|新北',
    '🇭🇰|🇲🇴|🇹🇼|(?i:hong[ _-]*kong|maca[ou]|taiwan|taipei)',
    '(?i:(^|[^a-z])(hk|hkg|mo|mac|tw|twn)([^a-z]|$))'
  ].join('|');
  const info = '剩余|剩餘|流量|到期|有效期|套餐|重置|官网|官網|订阅|訂閱';
  const infoRE = new RegExp(info);
  // 低倍率按名称中的标记识别：0.1倍率、0.1x、0.1X、0.1× 等，要求大于 0 且小于 1。
  // 未标倍率、1倍率及更高倍率不加入；这里只识别标记，不查询机场计费。
  const lowRate = '(^|[^0-9.])0\\.[0-9]*[1-9][0-9]*\\s*(?:倍率|[xX×](?:$|[^0-9A-Za-z.]))';
  const lowRateRE = new RegExp(lowRate);
  const jpSg = '日本|東京|东京|大阪|新加坡|新嘉坡|狮城|獅城|🇯🇵|🇸🇬|japan|tokyo|osaka|singapore|(^|[^a-z])(jp|sg|jpn|sgp)([^a-z]|$)';
  const jpSgRE = new RegExp(jpSg, 'i');
  const jpSgFilter = '(?i:' + jpSg + ')';
  // Mihomo 的集合过滤使用单个正则，两个前瞻确保地区和倍率同时匹配、顺序不限。
  const lowRateJpSgFilter = '^(?=[\\s\\S]*' + jpSgFilter + ')(?=[\\s\\S]*(?:' + lowRate + '))';
  // JS 和 Mihomo 的正则语法不同：显式节点用 JS 正则，集合用 region。
  const regionRE = /香港|澳门|澳門|台湾|台灣|臺灣|台北|臺北|高雄|新北|🇭🇰|🇲🇴|🇹🇼|hong[ _-]*kong|maca[ou]|taiwan|taipei|(^|[^a-z])(hk|hkg|mo|mac|tw|twn)([^a-z]|$)/i;
  const seenExcludedNames = new Set();
  const namedNodes = (config.proxies || []).filter(p => {
    if (!p || typeof p.name !== 'string') return false;
    // 名称相同的机场提示只显示一次，不让重复提示阻塞正常节点。
    if (!infoRE.test(p.name)) return true;
    if (seenExcludedNames.has(p.name)) return false;
    seenExcludedNames.add(p.name);
    return true;
  });
  const nodes = namedNodes.filter(p => !infoRE.test(p.name));
  const excludedNodes = namedNodes.filter(p => infoRE.test(p.name));
  const nodeNames = nodes.map(p => p.name);
  const allNodeNames = namedNodes.map(p => p.name);
  if (new Set(allNodeNames).size !== allNodeNames.length) {
    throw new Error('节点名称重复，请先为重复节点改名。');
  }
  if (allNodeNames.some(n => names.includes(n))) {
    throw new Error('节点名称与统一代理组同名，请先重命名该节点。');
  }
  const providers = config['proxy-providers'] || {};
  // 空的内联集合不能被 Mihomo 加载；移除后再生成所有组的 use 列表。
  for (const key of Object.keys(providers)) {
    if (providers[key].type === 'inline' &&
        Array.isArray(providers[key].payload) && !providers[key].payload.length) {
      delete providers[key];
    }
  }
  const providerNames = Object.keys(providers);
  if (!nodeNames.length && !providerNames.length) {
    throw new Error('没有节点或代理集合，请确认脚本执行顺序。');
  }
  const nonRegionalNodes = nodeNames.filter(n => !regionRE.test(n));
  const preferredNodes = nonRegionalNodes.filter(n => !lowRateRE.test(n));
  const lowRateNodes = nonRegionalNodes.filter(n => lowRateRE.test(n));
  const jpSgNodes = nonRegionalNodes.filter(n => jpSgRE.test(n));
  const preferredJpSgNodes = jpSgNodes.filter(n => !lowRateRE.test(n));
  const lowRateJpSgNodes = jpSgNodes.filter(n => lowRateRE.test(n));
  if (!nonRegionalNodes.length && !providerNames.length) {
    throw new Error('没有非港澳台节点，无法创建优选自动组。');
  }
  // 链式节点的拨号依赖必须仍然存在。仅将原组中唯一且确定的出口展开，
  // 多出口组不擅自改选，也不映射到包含当前节点的统一组，以免产生循环。
  const originalGroups = new Map(
    (config['proxy-groups'] || []).map(group => [group.name, group])
  );
  const builtInDialers = new Set(['DIRECT', 'REJECT', 'REJECT-DROP', 'COMPATIBLE']);
  function resolveDialer(target, visited = new Set()) {
    if (builtInDialers.has(target) || nodeNames.includes(target)) return target;
    if (visited.has(target)) throw new Error('链式代理依赖循环：' + target);
    const group = originalGroups.get(target);
    const choices = group && Array.isArray(group.proxies) ? [...new Set(group.proxies)] : [];
    if (!group || !['select', 'url-test', 'fallback', 'load-balance'].includes(group.type) ||
        choices.length !== 1 || (group.use && group.use.length) ||
        group.filter || group['exclude-filter'] || group['exclude-type'] ||
        group['include-all'] || group['include-all-proxies'] || group['include-all-providers']) {
      throw new Error('链式代理依赖“' + target + '”无法保留：请将 dialer-proxy 指定为明确的节点名称。');
    }
    const next = new Set(visited);
    next.add(target);
    return resolveDialer(choices[0], next);
  }
  function normalizeDialer(item) {
    if (!item['dialer-proxy']) return;
    const target = resolveDialer(item['dialer-proxy']);
    if (target === 'DIRECT') delete item['dialer-proxy'];
    else item['dialer-proxy'] = target;
  }
  // 只给尚未指定 IP 版本的域名节点设默认值；IP 字面量、显式设置和直连出口不变。
  function preferIPv6ForDomainNode(node) {
    if (node['ip-version'] != null || node.type === 'direct' ||
        typeof node.server !== 'string' || typeof node.name !== 'string' ||
        infoRE.test(node.name)) return;
    const host = node.server.trim().replace(/\.$/, '');
    if (/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+$/i.test(host) && !/^[0-9.]+$/.test(host)) {
      node['ip-version'] = 'ipv6-prefer';
    }
  }
  for (const node of namedNodes) {
    normalizeDialer(node);
    preferIPv6ForDomainNode(node);
  }
  const nodesByName = new Map(nodes.map(node => [node.name, node]));
  const completed = new Set();
  function checkChain(name, visiting = new Set()) {
    if (visiting.has(name)) throw new Error('链式代理节点依赖循环：' + name);
    if (completed.has(name)) return;
    const target = nodesByName.get(name)['dialer-proxy'];
    if (nodesByName.has(target)) {
      visiting.add(name);
      checkChain(target, visiting);
      visiting.delete(name);
    }
    completed.add(name);
  }
  for (const name of nodeNames) checkChain(name);
  // 集合内节点由集合的健康检查负责测速。
  for (const key of providerNames) {
    const provider = providers[key];
    normalizeDialer(provider);
    if (Array.isArray(provider.payload)) {
      for (const node of provider.payload) {
        normalizeDialer(node);
        preferIPv6ForDomainNode(node);
      }
    }
    provider['health-check'] = {
      ...(provider['health-check'] || {}),
      enable: true, url, interval: 300, lazy: false
    };
    // 集合下载若引用原机场组，改为直连，避免删除原组后的悬空引用。
    if (provider.proxy && !nodeNames.includes(provider.proxy) &&
        !['DIRECT', 'REJECT'].includes(provider.proxy)) {
      provider.proxy = 'DIRECT';
    }
  }
  function automatic(name, type, proxies, exclude, testUrl = url) {
    const group = {
      name, type, proxies: [...proxies], url: testUrl,
      interval: 300, lazy: false, 'exclude-filter': exclude,
      // 正常有节点时不影响选择；集合更新后若意外变空，拒绝请求而不自动直连。
      'empty-fallback': 'REJECT'
    };
    if (providerNames.length) group.use = [...providerNames];
    if (type === 'url-test') {
      const isStandardPreferred = name === preferredName || name === jpSgName;
      group.tolerance = isStandardPreferred || name === aiName ? 15 : 30;
      // 对 use 引入的集合节点应用同一条低倍率排除规则。
      if (isStandardPreferred) group['exclude-filter'] = [exclude, lowRate].join('|');
    }
    return group;
  }
  function jpSgAutomatic(name, proxies, filter) {
    return {
      ...automatic(name, 'url-test',
        proxies.length || providerNames.length ? proxies : ['REJECT'],
        [info, region].join('|')),
      filter
    };
  }
  const manual = {
    name: manualName, type: 'select',
    proxies: [...preferredGroups, loadBalanceName]
  };
  const gemini = {
    name: geminiName, type: 'select',
    // AI 放在首位，仍可手选节点；AI 不反向引用 Gemini。
    proxies: [aiName, ...nodeNames],
    url: 'https://gemini.google.com/',
    'exclude-filter': info,
    'empty-fallback': 'REJECT'
  };
  if (providerNames.length) gemini.use = [...providerNames];
  // AI 排除港澳台及机场提示，不按倍率筛选。
  const ai = automatic(aiName, 'url-test', nonRegionalNodes,
    [info, region].join('|'), 'https://chatgpt.com/');
  const relay = {
    name: relayName, type: 'select',
    proxies: [manualName, preferredName, aiName, 'DIRECT']
  };
  // 保留被名称规则剔除的节点，以便查看；不让正常分组或分流规则引用此组。
  const excluded = {
    name: excludedName, type: 'select',
    proxies: excludedNodes.map(p => p.name),
    filter: info,
    'empty-fallback': 'REJECT'
  };
  if (providerNames.length) excluded.use = [...providerNames];
  else if (!excluded.proxies.length) excluded.proxies = ['REJECT'];
  config.proxies = namedNodes;
  config['proxy-groups'] = [
    manual,
    ai,
    automatic(preferredName, 'url-test',
      preferredNodes.length || providerNames.length ? preferredNodes : ['REJECT'],
      [info, region].join('|')),
    jpSgAutomatic(jpSgName, preferredJpSgNodes, jpSgFilter),
    {
      ...automatic(lowRateName, 'url-test',
        lowRateNodes.length || providerNames.length ? lowRateNodes : ['REJECT'],
        [info, region].join('|')),
      // 显式节点已在 JS 中筛选；filter 负责筛选通过 use 引入的集合节点。
      // 无匹配节点时沿用 empty-fallback: REJECT，不混入普通倍率节点。
      filter: lowRate
    },
    jpSgAutomatic(lowRateJpSgName, lowRateJpSgNodes, lowRateJpSgFilter),
    {
      ...automatic(loadBalanceName, 'load-balance',
        lowRateNodes.length || providerNames.length ? lowRateNodes : ['REJECT'],
        [info, region].join('|')),
      filter: lowRate,
      timeout: 500,
      strategy: 'round-robin'
    },
    gemini,
    relay,
    excluded
  ];
  // 国内及局域网直连，其余交给手动选择。
  // GEOSITE / GEOIP 依赖客户端地理数据库，首次使用可能需要下载。
  // Mihomo 默认设置：请检查客户端对应的选项及覆写设置。
  // TCP 并发和统一延迟用于改善连接与测速的可比性。
  config['tcp-concurrent'] = true;
  config['unified-delay'] = true;
  // 默认启用核心 IPv6 和 DNS 的 AAAA 解析。
  config.ipv6 = true;
  // 不允许其他局域网设备连接本机代理。
  config['allow-lan'] = false;
  config['geo-auto-update'] = true;
  config['geo-update-interval'] = 24;
  config.profile = {
    ...(config.profile || {}),
    'store-selected': true
  };
  // 对齐 Clash Verge Rev v2.5.10 的应用内 DNS 覆写默认模板。
  const cvrDnsDefaults = {
    enable: true,
    listen: ':53',
    'enhanced-mode': 'fake-ip',
    'fake-ip-range': '198.18.0.1/16',
    'fake-ip-range6': 'fdfe:dcba:9876::1/64',
    'fake-ip-filter-mode': 'blacklist',
    'prefer-h3': false,
    'respect-rules': false,
    'use-hosts': false,
    'use-system-hosts': false,
    ipv6: true,
    'fake-ip-filter': [
      '*.lan',
      '*.local',
      '*.arpa',
      'time.*.com',
      'ntp.*.com',
      'time.*.com',
      '+.market.xiaomi.com',
      'localhost.ptlogin2.qq.com',
      '*.msftncsi.com',
      'www.msftconnecttest.com',
    ],
    'default-nameserver': [
      'system',
      '223.6.6.6',
      '8.8.8.8',
      '2400:3200::1',
      '2001:4860:4860::8888',
    ],
    nameserver: [
      '8.8.8.8',
      'https://doh.pub/dns-query',
      'https://dns.alidns.com/dns-query',
      'system',
    ],
    fallback: [],
    'nameserver-policy': {},
    'proxy-server-nameserver': [],
    'direct-nameserver': [],
    'direct-nameserver-follow-policy': false,
    'fallback-filter': {
      geoip: true,
      'geoip-code': 'CN',
      ipcidr: ['240.0.0.0/4', '0.0.0.0/32'],
      domain: ['+.google.com', '+.facebook.com', '+.youtube.com'],
    },
  };
  // CVR 只覆写开启的布尔项和非空字段；关闭或留空的项保留订阅原值。
  const cvrDnsOverrides = Object.fromEntries(Object.entries(cvrDnsDefaults).filter(([, value]) => {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') return value.trim().length > 0;
    if (Array.isArray(value)) return value.length > 0;
    return value != null && (typeof value !== 'object' || Object.keys(value).length > 0);
  }));
  config.dns = { ...(config.dns || {}), ...cvrDnsOverrides };
  config.mode = 'rule';
  // 机场额外规则：原来的“一分机场”统一映射为“手动选择”。
  // 下列规则优先于后面的国内/局域网默认规则，按从上到下的顺序匹配。
  // DIRECT = 直连；手动选择 = 跟随该组选中的子组。
  // DOMAIN = 仅匹配这个完整域名；DOMAIN-SUFFIX = 匹配域名及其子域名。
  const customPrependRules = [
    // ChatGPT / OpenAI：主站、API、鉴权、静态资源和文件域名。
    'DOMAIN-SUFFIX,chatgpt.com,AI',
    'DOMAIN-SUFFIX,openai.com,AI',
    'DOMAIN-SUFFIX,oaistatic.com,AI',
    'DOMAIN-SUFFIX,oaiusercontent.com,AI',
    'DOMAIN-SUFFIX,oaistatsig.com,AI',
    'DOMAIN,cdn.openaimerge.com,AI',

    // Gemini 主站、静态资源和带 gemini 字样的网页后端统一按关键词匹配。
    'DOMAIN-KEYWORD,gemini,Gemini',
    // Google 账号鉴权与风控端点。账号域名也供其他 Google 服务登录使用。
    'DOMAIN,accounts.google.com,Gemini',
    'DOMAIN,oauth2.googleapis.com,Gemini',
    'DOMAIN,jnn-pa.googleapis.com,Gemini',

    // 不含 gemini 字样的 Gemini 与 AI Studio 相关端点。
    'DOMAIN,robinfrontend-pa.googleapis.com,Gemini',
    'DOMAIN,proactivebackend-pa.googleapis.com,Gemini',
    'DOMAIN,geller-pa.googleapis.com,Gemini',
    'DOMAIN,bard.google.com,Gemini',
    'DOMAIN,makersuite.google.com,Gemini',
    'DOMAIN-SUFFIX,deepmind.com,Gemini',
    'DOMAIN-SUFFIX,deepmind.google,Gemini',

    // Gemini Canvas 的实时请求，以及 Google 防火墙清单中的辅助端点。
    'DOMAIN,signaler-pa.clients6.google.com,Gemini',
    'DOMAIN,waa-pa.clients6.google.com,Gemini',
    'DOMAIN-SUFFIX,aistudio.google.com,Gemini',
    'DOMAIN-SUFFIX,ai.google.dev,Gemini',
    // AI Studio 短域名及网页后端。
    'DOMAIN,ai.studio,Gemini',
    'DOMAIN,alkalicore-pa.clients6.google.com,Gemini',
    'DOMAIN,alkalimakersuite-pa.clients6.google.com,Gemini',
    'DOMAIN,webchannel-alkalimakersuite-pa.clients6.google.com,Gemini',

    // Gemini 在 Gmail、Docs、Drive 等 Workspace 产品中的侧栏后端。
    'DOMAIN,appsgenaiserver-pa.clients.google.com,Gemini',
    'DOMAIN,appsgenaiserver-pa.clients6.google.com,Gemini',
    'DOMAIN,appsgenaiserver-pa.googleapis.com,Gemini',

    // Gemini 页面可调用的 Google 共用站点和 API。
    // play.google.com 的网页与日志共用主机名，因此一起分流。
    'DOMAIN,play.google.com,Gemini',
    'DOMAIN,ogs.google.com,Gemini',
    'DOMAIN,apis.google.com,Gemini',
    'DOMAIN,myaccount.google.com,Gemini',
    'DOMAIN-SUFFIX,clients6.google.com,Gemini',

    // Gemini Code Assist IDE 的主 API。
    'DOMAIN,cloudaicompanion.googleapis.com,Gemini',

    // Google Antigravity 专用域名和 Gemini API 使用 Gemini 组。
    // Google API 单独匹配，避免接管整个 googleapis.com。
    'DOMAIN-SUFFIX,antigravity.google,Gemini',
    'DOMAIN,daily-cloudcode-pa.googleapis.com,Gemini',
    'DOMAIN,cloudcode-pa.googleapis.com,Gemini',
    'DOMAIN,aicode.googleapis.com,Gemini',
    'DOMAIN,businessaicode.googleapis.com,Gemini',
    'DOMAIN,generativelanguage.googleapis.com,Gemini',

    // Grok：网页及 x.ai 域名（含其 API 子域名）。
    'DOMAIN-SUFFIX,grok.com,AI',
    'DOMAIN-SUFFIX,x.ai,AI',

    // Claude / Anthropic：网页及 API 子域名。
    'DOMAIN-SUFFIX,claude.ai,AI',
    'DOMAIN-SUFFIX,anthropic.com,AI',

    // 其他 AI 服务：Perplexity 与 NotebookLM。
    'DOMAIN-SUFFIX,perplexity.ai,AI',
    'DOMAIN-SUFFIX,notebooklm.google.com,AI',

    // AI 比价网：priceai.cc 及其子域名走 AI中转站。
    'DOMAIN-SUFFIX,priceai.cc,AI中转站',

    // AI 中转站：统一通过 AI中转站组选择出口。
    'DOMAIN-SUFFIX,lyy.team,AI中转站',
    'DOMAIN-SUFFIX,zyzy111.xyz,AI中转站',

    'DOMAIN-SUFFIX,umapis.com,AI中转站',
    'DOMAIN-SUFFIX,rtoc.cc,AI中转站',

    // 我的个人网站 bxr0ask.asia：域名及其子域名直连。
    'DOMAIN-SUFFIX,bxr0ask.asia,DIRECT',

    // Bing：本人主要使用搜索功能，bing.com 及其子域名统一直连。
    'DOMAIN-SUFFIX,bing.com,DIRECT',

    // Steam 下载相关：下列内容分发、服务器及客户端下载域名走直连。
    // client-download 特例需位于下方 steampowered.com 通用代理规则之前。
    'DOMAIN-SUFFIX,steamcontent.com,DIRECT',
    'DOMAIN-SUFFIX,steamserver.net,DIRECT',
    'DOMAIN,client-download.steampowered.com,DIRECT',
    'DOMAIN-SUFFIX,steamcdn-a.akamaihd.net,DIRECT',

    // Steam 商店、社区、静态资源、聊天及 Valve 官网等：走“手动选择”组。
    // steampowered.com 下除上方已匹配的下载特例外，其余子域名走代理。
    'DOMAIN,store.steampowered.com,手动选择',
    'DOMAIN-SUFFIX,steamcommunity.com,手动选择',
    'DOMAIN-SUFFIX,steampowered.com,手动选择',
    'DOMAIN-SUFFIX,steamstatic.com,手动选择',
    'DOMAIN-SUFFIX,steam-chat.com,手动选择',
    'DOMAIN-SUFFIX,valvesoftware.com,手动选择'
  ];
  config.rules = [
    ...customPrependRules,
    'DOMAIN,localhost,DIRECT',
    'DOMAIN-SUFFIX,local,DIRECT',
    'DOMAIN-SUFFIX,lan,DIRECT',
    'DOMAIN-SUFFIX,home.arpa,DIRECT',
    'IP-CIDR,0.0.0.0/8,DIRECT,no-resolve',
    'IP-CIDR,10.0.0.0/8,DIRECT,no-resolve',
    'IP-CIDR,100.64.0.0/10,DIRECT,no-resolve',
    'IP-CIDR,127.0.0.0/8,DIRECT,no-resolve',
    'IP-CIDR,169.254.0.0/16,DIRECT,no-resolve',
    'IP-CIDR,172.16.0.0/12,DIRECT,no-resolve',
    'IP-CIDR,192.168.0.0/16,DIRECT,no-resolve',
    'IP-CIDR,224.0.0.0/4,DIRECT,no-resolve',
    'IP-CIDR6,::/128,DIRECT,no-resolve',
    'IP-CIDR6,::1/128,DIRECT,no-resolve',
    'IP-CIDR6,fc00::/7,DIRECT,no-resolve',
    'IP-CIDR6,fe80::/10,DIRECT,no-resolve',
    'IP-CIDR6,ff00::/8,DIRECT,no-resolve',
    'GEOSITE,cn,DIRECT',
    'GEOIP,CN,DIRECT',
    'MATCH,手动选择'
  ];
  // 原规则集合可能仍被 DNS 使用，保留定义但不沿用原来的路由规则。
  delete config['sub-rules'];
  return config;
}
