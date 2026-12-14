// ==UserScript==
// @name         抖音轻优化（本地）
// @namespace    local.douyin.lite
// @version      1.8.1
// @description  抖音网页版减负：拦截埋点、屏蔽登录弹窗/弹幕/礼物/购物、左侧导航只留推荐关注朋友我的、顶部只留通知消息头像搜索、右侧听抖音和更多菜单、隐藏广告卡片、视频下载，纯本地无外网依赖
// @author       CETACEA
// @match        https://*.douyin.com/*
// @exclude      https://creator.douyin.com/*
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_download
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  var W = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;

  // ====== 配置：想关哪个就把 true 改成 false ======
  var CONFIG = {
    blockTracking: true,    // 拦截埋点请求
    blockLogin: true,       // 屏蔽登录弹窗
    blockDanmaku: true,     // 屏蔽弹幕
    blockGift: true,        // 屏蔽礼物特效
    blockShop: true,        // 屏蔽购物信息
    blockLeftTabs: true,    // 左侧导航只留推荐/关注/朋友/我的
    blockTopButtons: true,  // 顶部只留通知/消息/头像/搜索
    blockRightBar: true,    // 右侧听抖音/更多菜单
    hideAds: true,          // 隐藏广告卡片
    videoDownload: true     // 视频下载按钮
  };

  // ====== 1. 埋点拦截 ======
  if (CONFIG.blockTracking) {
    var BLOCK = /(^|\.)(mcs|mon|vcs)\.zijieapi\.com$|(^|\.)log\.snssdk\.com$|(^|\.)mcs\.snssdk\.com$/i;
    var shouldBlock = function (url) {
      try { return BLOCK.test(new URL(url, W.location.href).hostname); } catch (e) { return false; }
    };

    var _fetch = W.fetch;
    if (_fetch) {
      W.fetch = function (input, init) {
        var url = typeof input === 'string' ? input : ((input && input.url) || '');
        if (shouldBlock(url)) return Promise.resolve(new Response('', { status: 204 }));
        return _fetch.call(this, input, init);
      };
    }

    var _xhr = W.XMLHttpRequest;
    var _open = _xhr.prototype.open;
    _xhr.prototype.open = function (method, url) {
      this.__dyBlocked = shouldBlock(url);
      return _open.apply(this, arguments);
    };
    var _send = _xhr.prototype.send;
    _xhr.prototype.send = function () {
      if (this.__dyBlocked) {
        try { this.dispatchEvent(new Event('loadend')); } catch (e) {}
        return;
      }
      return _send.apply(this, arguments);
    };

    if (W.navigator.sendBeacon) {
      var _beacon = W.navigator.sendBeacon;
      W.navigator.sendBeacon = function (url) {
        if (shouldBlock(url)) return true;
        return _beacon.apply(W.navigator, arguments);
      };
    }
  }

  // ====== 2. 登录弹窗：伪造本地状态 ======
  if (CONFIG.blockLogin) {
    try {
      localStorage.removeItem('UNLOGIN_CLARITY_NEW');
      localStorage.setItem('HasUserLogin', '1');
      localStorage.setItem('has_login_show', JSON.stringify({
        count: 1, lastTime: Date.now() - 432e5, firstTime: Date.now() - 432e5
      }));
    } catch (e) {}
  }

  // ====== 3. UI 屏蔽样式（弹幕/礼物/购物/登录/精选入口） ======
  var css = [];
  if (CONFIG.blockLogin) css.push('div[id^="login-full-panel-"]', '.douyin_login_iframe', '.dy-account-close');
  if (CONFIG.blockDanmaku) css.push('.basePlayerContainer .danmu', 'xg-danmu.xgplayer-danmu', '#DanmakuLayout');
  if (CONFIG.blockGift) css.push('#GiftTrayLayout', '#GiftEffectLayout', '#GiftMenuLayout', 'div[id^="gift_effect_bg_"]');
  if (CONFIG.blockShop) css.push('.xgplayer-shop-anchor');
  if (CONFIG.blockLeftTabs) css.push('a[href*="/jingxuan"]');

  if (css.length) {
    var style = document.createElement('style');
    style.id = 'dy-lite-style';
    style.textContent = css.map(function (s) { return s + '{display:none!important}'; }).join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ====== 4. 左侧导航 / 顶部按钮 / 右侧工具栏（按文字匹配，不依赖易变类名） ======
  if (CONFIG.blockLeftTabs || CONFIG.blockTopButtons || CONFIG.blockRightBar) {
    var LEFT_HIDE = ['抖音精选', '精选', 'AI抖音', 'AI 抖音', '直播', '放映厅', '短剧', '小游戏'];
    var TOP_HIDE = ['充钻石', '客户端', '壁纸', '投稿'];
    var RIGHT_HIDE = ['听抖音', '...', '…', '•••', '更多'];

    var hideUp = function (el, maxW, maxH) {
      var p = el;
      for (var k = 0; k < 4 && p && p !== document.body; k++) {
        var r = p.getBoundingClientRect();
        if (r.height >= 16 && r.height <= maxH && r.width >= 16 && r.width <= maxW) {
          if (p.style.display !== 'none') p.style.setProperty('display', 'none', 'important');
          return true;
        }
        p = p.parentElement;
      }
      return false;
    };

    var hitLeft = function (t) {
      if (!t || t.length > 20) return false;
      for (var q = 0; q < LEFT_HIDE.length; q++) {
        if (t.indexOf(LEFT_HIDE[q]) >= 0) return true;
      }
      return false;
    };

    var lastRun = 0;
    var cleanUI = function (force) {
      var now = Date.now();
      if (!force && now - lastRun < 300) return;
      lastRun = now;

      var all = document.querySelectorAll('a, span, button, div');
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        var t = (el.textContent || '').trim();
        if (!t || t.length > 20) continue;
        var rect = el.getBoundingClientRect();

        // 左上角“抖音精选”头部
        if (CONFIG.blockLeftTabs && t.indexOf('抖音精选') >= 0) {
          if (rect.left < 450 && rect.top < 320 && rect.width < 500 && rect.height > 0 && rect.height < 200) {
            el.style.setProperty('display', 'none', 'important');
            var lp = el.parentElement;
            if (lp && lp !== document.body) {
              var lpr = lp.getBoundingClientRect();
              if (lpr.width < 500 && lpr.height > 0 && lpr.height < 200) {
                lp.style.setProperty('display', 'none', 'important');
              }
            }
          }
          continue;
        }

        if (CONFIG.blockLeftTabs && hitLeft(t)) {
          if (rect.left < 200 && rect.width < 220) {
            hideUp(el, 280, 160);
            continue;
          }
        }
        if (CONFIG.blockTopButtons && TOP_HIDE.indexOf(t) >= 0) {
          if (rect.top < 160) {
            el.style.setProperty('display', 'none', 'important');
          }
          continue;
        }
        if (CONFIG.blockRightBar && RIGHT_HIDE.indexOf(t) >= 0) {
          if (rect.left > W.innerWidth * 0.6) {
            hideUp(el, 220, 140);
            if (t === '听抖音') {
              var n = el;
              for (var lv = 0; lv < 4 && n; lv++) {
                var sb = n.nextElementSibling;
                while (sb) {
                  var sr = sb.getBoundingClientRect();
                  if (sr.width > 0 && sr.width < 160 && sr.height > 0 && sr.height < 160) {
                    sb.style.setProperty('display', 'none', 'important');
                  }
                  sb = sb.nextElementSibling;
                }
                n = n.parentElement;
              }
            }
          }
        }
      }
    };

    var bootClean = function () {
      cleanUI(true);
      setInterval(function () { cleanUI(false); }, 400);
      try {
        new MutationObserver(function () { cleanUI(false); }).observe(document.body, { childList: true, subtree: true });
      } catch (e) {}
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootClean, { once: true });
    } else {
      bootClean();
    }
  }

  // ====== 5. 隐藏广告卡片 ======
  if (CONFIG.hideAds) {
    var lastScan = 0;
    var hideAdCards = function () {
      var now = Date.now();
      if (now - lastScan < 800) return;
      lastScan = now;
      var marks = document.querySelectorAll('span');
      for (var i = 0; i < marks.length; i++) {
        var el = marks[i];
        if (el.childElementCount !== 0) continue;
        var t = (el.textContent || '').trim();
        if (t !== '广告' && t !== '廣告') continue;
        var p = el;
        for (var k = 0; k < 10 && p; k++) {
          if (p.offsetHeight > 400) {
            if (p.style.display !== 'none') p.style.display = 'none';
            break;
          }
          p = p.parentElement;
        }
      }
    };
    var startAds = function () {
      hideAdCards();
      new MutationObserver(hideAdCards).observe(document.documentElement, { childList: true, subtree: true });
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startAds, { once: true });
    } else {
      startAds();
    }
  }

  // ====== 6. 视频下载 ======
  if (CONFIG.videoDownload) {
    var findAwemeInfo = function (start) {
      var node = start;
      while (node) {
        var keys;
        try { keys = Object.keys(node); } catch (e) { keys = []; }
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          if (k.indexOf('__reactFiber$') === 0 || k.indexOf('__reactInternalInstance$') === 0) {
            var fiber = node[k];
            var guard = 0;
            while (fiber && guard++ < 60) {
              var props = fiber.memoizedProps;
              if (props && props.awemeInfo && typeof props.awemeInfo === 'object') {
                return props.awemeInfo;
              }
              fiber = fiber.return;
            }
          }
        }
        node = node.parentElement;
      }
      return null;
    };

    var pickVideoUrls = function (aweme) {
      var list = [];
      var v = aweme && aweme.video;
      if (!v) return list;
      if (v.play_addr && v.play_addr.url_list) list = list.concat(v.play_addr.url_list);
      if (Array.isArray(v.bit_rate)) {
        v.bit_rate.forEach(function (b) {
          if (b && b.play_addr && b.play_addr.url_list) list = list.concat(b.play_addr.url_list);
        });
      }
      return list;
    };

    var downloadCurrent = function () {
      var anchor = document.querySelector('.basePlayerContainer') || document.body;
      var aweme = findAwemeInfo(anchor) || findAwemeInfo(document.body);
      if (!aweme) { alert('没定位到当前视频的数据，刷新后再试'); return; }
      var urls = pickVideoUrls(aweme);
      if (!urls.length) { alert('没解析到视频地址'); return; }
      var url = urls[0];
      var name = 'douyin_' + (aweme.aweme_id || Date.now()) + '.mp4';
      if (typeof GM_download === 'function') {
        GM_download({
          url: url,
          name: name,
          onerror: function (e) { alert('下载失败：' + (e && e.error ? e.error : '未知错误')); }
        });
      } else {
        var a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    };

    var injectBtn = function () {
      if (document.querySelector('.dy-lite-dl')) return;
      var btn = document.createElement('button');
      btn.className = 'dy-lite-dl';
      btn.textContent = '下载';
      btn.title = '下载当前视频';
      btn.style.cssText = 'position:fixed;left:24px;top:500px;z-index:2147483647;padding:5px 10px;border-radius:6px;border:1px solid rgba(255,255,255,.35);background:rgba(190,30,45,.85);color:#fff;font-size:12px;cursor:pointer;';
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        downloadCurrent();
      });
      document.body.appendChild(btn);
    };

    var bootDownload = function () {
      injectBtn();
      setInterval(injectBtn, 2000);
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootDownload, { once: true });
    } else {
      bootDownload();
    }
  }
})();
