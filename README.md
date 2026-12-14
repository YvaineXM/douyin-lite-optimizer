# 抖音轻优化（本地）

给抖音网页版减负的 Tampermonkey / ScriptCat 用户脚本，纯本地实现，不依赖任何外部库。

## 功能

- 拦截埋点请求（mcs / mon / vcs.zijieapi.com、log.snssdk.com 等）
- 左侧导航只留 推荐 / 关注 / 朋友 / 我的
- 顶部只留 通知 / 消息 / 头像 / 搜索
- 隐藏右侧的「听抖音」和「…」更多菜单
- 屏蔽登录弹窗、弹幕、礼物特效、购物信息
- 隐藏带「广告」角标的卡片
- 视频下载按钮（解析当前视频地址）

## 安装

1. 先装一个用户脚本管理器：Tampermonkey 或 ScriptCat
2. 打开 [douyin-lite-optimizer.user.js](./douyin-lite-optimizer.user.js) 点安装

## 配置

脚本开头有一个 CONFIG 对象，想关哪个功能就把对应的 true 改成 false。

## 说明

UI 屏蔽按文字和位置匹配，不依赖抖音随时会变的随机类名；抖音改版后如果哪一项失效，改脚本里对应的文字列表即可。
