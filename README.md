# Clash 扩展脚本

为 Clash Verge Rev、FlClash 和 Bettbox 提供统一代理组及分流规则。

- [CVR 版本](统一代理组扩展脚本-CVR.js) · [Raw 链接](https://raw.githubusercontent.com/TeaDrink666/clash-extension-scripts/main/%E7%BB%9F%E4%B8%80%E4%BB%A3%E7%90%86%E7%BB%84%E6%89%A9%E5%B1%95%E8%84%9A%E6%9C%AC-CVR.js)
- [FlClash / Bettbox 版本](统一代理组扩展脚本-FlClash-Bettbox.js) · [Raw 链接](https://raw.githubusercontent.com/TeaDrink666/clash-extension-scripts/main/%E7%BB%9F%E4%B8%80%E4%BB%A3%E7%90%86%E7%BB%84%E6%89%A9%E5%B1%95%E8%84%9A%E6%9C%AC-FlClash-Bettbox.js)
- [版本说明与设置](版本说明.md)

将对应脚本的完整内容复制到客户端的 JavaScript 扩展脚本编辑器，保存并重新加载配置。

显示顺序：手动选择、AI、Google、优选自动、低倍率优选自动、低倍率优选自动-JP&SG、AI中转站、剔除节点。手动选择仅包含优选自动、低倍率优选自动和低倍率优选自动-JP&SG，默认优选自动。

「AI中转站」是手动选择组，只包含手动选择、优选自动、AI 和直连，不直接包含节点。`lyy.team`、`zyzy111.xyz`、`umapis.com`、`rtoc.cc`、`priceai.cc` 及其子域名均走此组。客户端可能保留已保存的选择。

「剔除节点」列出被剩余流量、到期、订阅等名称关键词筛掉的条目，也包含代理集合中的匹配条目。这个组不参与分流，也不会被其他组引用。仅因地区或倍率不符合而没进某个优选组的节点，不属于这里。

Bettbox 多订阅聚合时，各成员的真实线路优先于信息提示条目，并在聚合后按名称生成「剔除节点」组，避免同参数提示项覆盖真实线路。不同订阅之间的去重优先级及同参数真实线路合并仍由 Bettbox 决定。单订阅、FlClash 和 CVR 行为不变。

脚本保留订阅节点与代理集合，替换机场原有代理组及路由规则。国内和局域网直连，其余通过“手动选择”；AI、Bing、Steam 及个人网站另有专用规则，使用前可按需修改。

仓库不包含订阅链接、节点凭据或客户端配置。本地修改后，需要重新复制到客户端才能生效。

低倍率优选自动：仅纳入名称标有大于 0、严格小于 0.5 倍率（不含 0.5）（如 `0.1倍率`、`0.1x`、`0.1X`、`0.1×`）的非港澳台节点，未标倍率的节点不纳入。根据名称判断，实际计费以机场为准。切换容差为 30 ms；没有匹配节点时拒绝请求。可在「手动选择」组中选用。

「优选自动」纳入 0.5 倍及以上和未标倍率的非港澳台节点，排除大于 0、严格小于 0.5 倍率的节点，切换容差 15 ms；「低倍率优选自动」只纳入大于 0、严格小于 0.5 倍率的非港澳台节点，切换容差 30 ms。没有匹配节点时不回退直连。

「低倍率优选自动-JP&SG」进一步仅纳入日本及新加坡的低倍率节点，沿用 30 ms 容差，仅由「手动选择」引用。没有匹配节点时拒绝请求。

GitHub 相关流量直接走「优选自动」，不跟随「手动选择」的低倍率选项。使用 `DOMAIN-KEYWORD,github` 加 `ghcr.io`、`gh.io`、`git.io` 三条后缀规则，共四条；关键词可能匹配其他包含 github 的域名。

## Google 分流

YouTube、`drive.google.com` 和 `drive.usercontent.google.com` 优先走「手动选择」。其中 Drive 主站按域名分流，页面请求也走「手动选择」。Google Play／Chrome 下载不再设置「手动选择」专用例外，通常按 Google 分流；共享域名若先匹配 YouTube 等规则，则按首条命中为准。

其余由 `GEOSITE,google` 覆盖的流量走「Google」，包括搜索、登录和 Play 商店浏览及下载；Gemini、Antigravity、AI Studio 短域名、reCAPTCHA 和 `googleusercontent.com` 同样走「Google」。NotebookLM 保留「AI」，优先于 Google 兜底。需使用含 `google`、`youtube` 分类的 GeoSite 数据。

「Google」仍用 `https://gemini.google.com/` 自动测速，不限制地区或倍率。测速不等于验证各项服务可用；按域名分流也不能保证覆盖所有下载路径。

排查出口时，先记下「Google」当前节点，关闭旧连接后重试。详见[版本说明](版本说明.md#google-分流排查)。
