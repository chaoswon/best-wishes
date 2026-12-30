# Starlit Gift

一个基于 Three.js 粒子场景与 MediaPipe Hands 手势识别的数字圣诞礼物单页。

## 运行

```bash
npm install
npm run dev
```

在第二个终端运行 `python3 server/gifts.py`，为开发和预览提供礼物保存服务。打开 Vite 提示的本地地址即可体验。摄像头手势需要在 `localhost` 或 HTTPS 环境下授权。

## 交互

- 收礼和预览入口先引导摄像头授权。识别就绪后，面向镜头张掌拆封，捏合翻阅照片，握拳收下祝福。权限被拒或设备不可用时可关闭引导或重试。
- 树上的绽放、聚拢、摘取回忆和许愿只接受摄像头手势。制作、订单及支付使用普通表单操作。
- 制作分为贺卡、照片、检查三个步骤，最多 12 张照片。确认信息后可预览或进入付款。

页面的粒子树视觉方向参考了以下 GitHub 开源项目，当前页面在本项目内重新实现了粒子树、照片卡片与手势状态逻辑，并保留了项目自己的交互和视觉样式。

- [electronicminer/gesture-Christmas_tree-3d_with_photo](https://github.com/electronicminer/gesture-Christmas_tree-3d_with_photo)
- [wangxj26/starlit-christmas-tree](https://github.com/wangxj26/starlit-christmas-tree)

## 国内付费礼盒

制作端可以选择 ¥6.90 礼盒，编排照片与配文，填写称呼、署名并预览。订单持有者可保存私密找回链接，也可用原浏览器的订单选择框恢复。直接发给收件人的是支付完成后的礼物链接。海外制作入口跳转至国内付费制作页，已有分享链接仍在原域名读取。

支付配置为空时可运行礼盒制作和本地预览。生产支付和回调使用同一国内源站，以 `/api/gifts/pay/` 为前缀。首次启用时将 `server/gifts.py`、`orders.py`、`channels.py` 放在同一目录，使用安装了 `server/requirements-pay.txt` 的 Python 环境启动后端。systemd 可通过 drop-in 设置 `ExecStart` 和 `EnvironmentFile`。密钥文件需可由服务账户读取。

| 配置项 | 用途 |
| --- | --- |
| GIFT_ORIGIN | 国内站完整 HTTPS 源，如 https://best-wishes.chaoswon.club |
| GIFT_PAY_METHODS | 以逗号分隔实际签约的产品，支付宝手机网站对应 wap，电脑网站对应 page |
| ALI_APPID、ALI_SELLER_ID | 支付宝应用 ID 与收款方 PID |
| ALI_PRIVATE_KEY_FILE、ALI_PUBLIC_KEY_FILE | RSA2 公钥模式的应用私钥与支付宝公钥 PEM |

支付宝异步通知路径为 `/api/gifts/pay/notify/alipay`。微信内打开的用户可复制继续付款链接到系统浏览器，链接有效期 15 分钟。

安装支付依赖后执行 `python -m unittest discover -s server/tests -v` 运行离线回归。服务每分钟检查待确认的支付尝试和待退的重复流水。使用与服务一致的 `GIFT_DB` 执行 `python server/payment_report.py --date YYYY-MM-DD` 可查看该日创建并已交付的订单数、未关闭支付尝试与待核实退款。渠道日账单须与商户后台核对。

生产验收使用签约商户分别验证手机及桌面支付宝、跨浏览器继续付款、关页找回和原路退款。

## 支付宝和微信个人收款码

国内站点可在服务环境中设置 `GIFT_QR_ALIPAY` 和 `GIFT_QR_WECHAT`，值为服务账户可读的真实收款码 PNG/JPEG 绝对路径。项目附带的图片素材位于 `server/payment-assets/alipay.jpg` 和 `server/payment-assets/wechat.jpg`，部署时可将这两个路径注入服务环境。重启服务后，国内首页根据已配置的收款码同时开放支付宝和微信 ¥6.90 礼盒。人工收款期间留空 `GIFT_PAY_METHODS`。订单保存礼盒内容，买家选平台付款并提交完整交易单号，在原订单或私密找回链接查看进度。

交易单号提交会先按平台格式做保守分类。支付宝 28 位、以 `20` 开头的纯数字交易号和微信 28 位、以 `420` 开头的纯数字交易号会自动进入已确认状态并发放礼盒。纯数字但长度、前缀或平台不匹配的输入会直接驳回，订单号本身、全相同数字、连续数字和明显格式错误也会直接驳回。包含字母的非确定格式只会进入待核款，格式判断不能证明真实到账，后台仍需核对商户账单。

在国内服务器使用礼盒服务的数据库核款：

```sh
export GIFT_DB=/var/lib/starlit-gifts/gifts.sqlite3
cd /opt/starlit-gifts
python3 manual.py list
python3 manual.py confirm 订单号 alipay 完整交易单号 --received-yuan 6.90
python3 manual.py reject 订单号 wechat 完整交易单号
```

请在支付宝或微信的商家账单中核对实际到账 ¥6.90、平台、交易单号及付款备注后执行 confirm。已确认订单会显示可分享的礼盒。reject 适用于平台或单号填错等情况，买家可在原订单更正。平台参数使用 alipay 或 wechat。

国内站的独立核款后台位于 `/admin/`。用管理员密码登录，在「待核款」中核对平台、礼盒订单号、交易单号及实际到账金额，然后确认发放或退回更正。处理结果可在「已发放」和「已退回」查看。后台使用 HTTPS 和有效期 8 小时的会话，退出登录或服务重启会结束会话。服务端从 `GIFT_ADMIN_PASSWORD_SHA256` 读取高强度随机密码的 SHA-256 摘要，从私有环境配置注入。

## 配乐与手势资源

《平安夜 · 炉边钢琴》为本项目重新编排、演奏及混音的器乐版。旋律来自 Franz Xaver Gruber 的《Stille Nacht》。钢琴使用 Alexander Holm 的 Salamander Grand Piano 采样，经 Tone.js 提供的音频进行移调、剪辑和混音。[采样说明](https://tonejs.github.io/audio/salamander/README) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)

开发和构建前运行 `scripts/prepare-hands.mjs`，生成当前模型需要的资源和 gzip 副本。国内 Nginx 在 `/vendor/gesture-v1/` 启用 `gzip_static on` 和版本化缓存。更新模型时请同步变更资源路径版本。
