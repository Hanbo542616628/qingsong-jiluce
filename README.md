# 轻松记录厕

用微信开发者工具导入仓库根目录。真机预览请运行 `node scripts/build-loop-preview.js`，导入它输出的精简工程目录。四个入口共用同一个小程序，后端配置见 [云开发部署说明](./docs/cloud.md) 和 [云托管接入与回退](./docs/cloudrun.md)。经期、健身和饮食记录仅保存在当前设备。

使用 Node.js 22 或更高版本运行 `node --test tests/*.test.js`。执行 `node scripts/build-demo.js` 可生成 `previews/v2/interactive.html`，在浏览器离线预览。下文的历次截图、演示、备份和微信预览码仅留在开发机上，仓库只保留重建所需的源文件和测试素材。

一个用连续镜头记录如厕过程的原生微信小程序。保留薄荷水磨石隔间，另有椰风海滩、落日沙海、爵士酒吧、蘑菇森林、小溪石滩、日照雪山、月球基地、珊瑚海底、日出茶山和熔岩火山。另有雪夜圣诞村、新春灯火院和玫瑰心湖三个节日场景。每个地点都有配套马桶、远景、脚边地面和可互动的角色。上滑后镜头先绕到白 T 恤的后侧，再沿肩膀进入坐姿第一人称。画面、人物和音效均为本项目原创。

## 四种日常记录

[健身与饮食交互方案（单文件）](./previews/daily-plan.html) · [开发预览](./previews/v2/daily.html) · [四个入口画面](./previews/v2/daily-modes.jpg) · [四个日历](./previews/v2/four-calendars.jpg) · [新版坐姿](./previews/v2/seated-hands.jpg) · [操作与统计规则](./docs/daily-modes.md) · [四模式预览工程](./versions/dundun-calendar-20261213.zip) · [改动前备份](./versions/dundun-before-calendars-20261213-101434.zip)

左上角从左到右为如厕、经期、健身、饮食，右上角为全局音量。再点当前模式可查看该模式的记录。首页轻点马桶也能打开如厕日历，上滑仍然开盖入座，点击场景访客会触发原来的互动。

健身用跑道秒表计时，力量训练可以计组，快走、跑步、骑行、游泳可以记距离。三餐手记按日展示四个餐盘，点餐盘填菜名或选食物，点「同上次」可以直接复用之前的一餐。两个新模式均可沿用上次内容、补记、更改和删除。健身、饮食和计时独立保存在本机。新页面和插画位于 `miniprogram/daily` 分包，和原有动作分包分开加载。用 `node scripts/build-meal-plates.js` 重绘餐盘。更新图标使用 `node scripts/build-daily-icons.js` 和 `node scripts/build-control-icons.js`。运行 `node scripts/build-demo.js` 生成交互页，运行 `node scripts/check-daily.js` 和 `node scripts/check-calendars.js` 检查完整路径与四个日历的翻页，再更新预览图，最后运行 `node scripts/build-daily-plan.js` 打包独立方案。

## 经期记录

点首页左上角第二个红水滴进入经期页，点第一个马桶图标回到刚才的场景。点「经期来了」立即记下今天，睡莲随即打开。上下滑动水滴调整经量，上滑减少，下滑增加。左右滑动调整血色，三档依次为浅红、鲜红、暗红。轻点中央水滴可切换当日疼痛，依次为轻、中、重。按住时预览，松手才保存。也能点下面的档位，再点一次取消。点「今天结束」后当天仍计入本次经期，误触可以撤销或继续记录。

「补记经期」和日历使用同一个月视图。先点某天，再点「设为开始日」或「设为结束日」。最新一段可只记开始日，之后再补结束日。更早的日期可以跨月配对，浅橙色表示正在选的日期，粉色带表示已记录的经期。要把开始日调早或结束日调晚，在空白日期标记后点「接到」或「接上」确认。已有记录支持改期、确认删除和撤销最近一步。

在日历上左右滑动翻月。点已记录日期后可滑动小水滴或直接点档位。水滴数量表示经量，颜色表示经血颜色，左下角一到三个竖闪电表示疼痛。旧版的疼痛仍存为疼痛，颜色留空。再次点击已选档位可清除该项。

日期按设备本地日历计算。经期记录只保存在本机的 `dundun.period.v1`，清除存储会丢失这些记录。经期数据不参与如厕统计，不上传云端。至少记录两个开始日后，按实际间隔和持续天数在本地估算下一次经期。估算日期只读，不计入实录，不能作为避孕依据。[估算规则与来源](./docs/daily-modes.md)

[交互预览](./previews/v2/interactive.html) · [疼痛和跨月预测](./previews/v2/period-calendar.jpg) · [睡莲动画](./previews/v2/period-bloom.gif) · [调节经量和颜色](./previews/v2/period-swipe.jpg) · [九种颜色和经量组合](./previews/v2/period-nine.jpg)

改动水滴图标后运行 `node scripts/build-period-icons.js`，再运行 `node scripts/build-demo.js` 更新离线交互页，随后可用 `node scripts/check-period.js` 验证两种屏幕尺寸的操作，用 `node scripts/preview-period.js` 重新生成画面和动画。预览脚本使用单独的浏览器环境和示例日期。

## 先体验

[场景放映室](./previews/v2/places.html)可直接点选全部 14 个地点。运行 `node scripts/preview-visitors.js` 生成互动图集，运行 `node scripts/check-festival-guests.js` 验证节日冷启动和点击响应。

在首页停留几秒，可以看到猫跳上吧凳打拍子，松鼠从树冠沿树干下探，青蛙从桥下跃上荷叶，企鹅沿雪坡转弯。轻点角色可以触发动作和对应场景的短音。上滑与左右换景仍然优先，坐下后沿用按压手势。松手立即停止用力循环音效，达标时单独播放落水声。

[节日互动动图](./previews/v2/festival-guests.gif) · [吧凳、树干和桥洞](./previews/v2/stool-tree-bridge.gif) · [坐姿视角](./previews/v2/visitors-seated.jpg) · [节日改版前备份](./versions/dundun-before-festival-20261212-2146.zip)

[14 个地点的互动预览](./previews/v2/visitors.jpg) · [骆驼与螃蟹](./previews/v2/crabs-and-camel.gif) · [擦拭和起身转向](./previews/v2/visitors-wipe-turn.gif) · [改动前备份](./versions/dundun-before-visitors-20261212-212008.zip)

双击打开 [交互预览](./previews/v2/interactive.html)。在手机上滑动、长按，在电脑上用鼠标按住拖动。预览包含生产页面、场景、手势逻辑和本机记录服务。 [从山脚到落水扣盖的有声短片](./previews/v2/mountain-finale.mp4) · [完整操作演示](./previews/v2/scene-sound.mp4) · [动作分镜](./previews/v2/storyboard.png) · [入座穿模修正对照](./previews/v2/body-contact.png) · [合盖连续实帧](./previews/v2/closing-contact.png)

本次改动前的原生工程和构建脚本保存在[屎山版本之前的快照](./versions/dundun-before-summit-20261207.zip)。更早的历史版本如下。[本次调整前的勾趾与快速合盖版](./versions/dundun-v20-toes-and-lid.zip) · [膝前空间版](./versions/dundun-v19-footwell.zip) · [手与裤腰同步版](./versions/dundun-v18-waistband.zip) · [前倾落座版](./versions/dundun-v17-forward-bend.zip) · [前一版落座动作](./versions/dundun-v16-seated.zip) · [衣裤轮廓细化版](./versions/dundun-v15-garments.zip) · [衣裤细化前的镜头版](./versions/dundun-v14-camera.zip) · [早期入座镜头](./versions/dundun-v13-index.zip) · [早期坐姿版](./versions/dundun-v12-seated.zip) · [早期握纸版](./versions/dundun-v11-grip.zip) · [转场逐帧复核版](./versions/dundun-v10-continuity.zip) · [空蹲双手势版](./versions/dundun-v9-empty-gestures.zip) · [直接塑形与月度日历版](./versions/dundun-v8-direct-sculpt.zip) · [首次悬空塑形版](./versions/dundun-v7-sculpt.zip) · [首次升空版](./versions/dundun-v6-reveal.zip) · [私密隔间版](./versions/dundun-v5-private-stalls.zip) · [日历盖章版](./versions/dundun-v4-calendar-edition.zip) · [主题重制版](./versions/dundun-v3-theme-edition.zip) · [早期十隔间预览](./versions/dundun-v2-ten-rooms.html) · [第一版交互预览](./previews/interactive.html)

首页左右滑动，马桶压低蓄力，带一点转身向上跳出画面。两个房间在同一机位横移交接，新马桶从上方落到地面，镜头继续环绕。坐着换房时，只有脚下和周围的装潢移动，手、衣物和座圈保持在原位。平日冷启动从 11 个常规场景中随机选择，避开上次最后使用的地点。全年可手动滑到所有 14 个地点。从后台返回或继续未完成的记录会回到原处。[薄荷水磨石](./previews/v2/room-interiors/00-idle.png) · [十个新地点](./previews/v2/room-interiors/idle.jpg) · [首页换房动图](./previews/v2/festivals/fixture-hop.gif) · [坐姿实景](./previews/v2/room-interiors/seated.jpg)

节日按北京时间匹配。圣诞、春节和情人节（2 月 14 日）冷启动分别进入雪夜圣诞村、新春灯火院和玫瑰心湖。情人节与春节重叠时优先春节。常规场景也有对应的节日挂饰和地垫。春节从除夕持续到正月初七，元宵为正月十五，端午为五月初五，中秋为八月十五，均按农历。圣诞装饰在公历 12 月 24–26 日出现，元旦装饰在 1 月 1 日出现。本次如厕期间跨过午夜，整段动作沿用开始时的装饰。[七个节日实景与指定日期体验](./previews/v2/festivals/index.html) · [地点更新前的微信预览工程](./versions/dundun-before-locations-20261210.zip)

1. 向上滑开盖。穿白色 T 恤和蓝色牛仔裤的人物走近马桶，转身站稳。右手伸向牛仔裤侧缝，合拢手指抓住裤腰。侧后方镜头中能看到上身从髋部向前弯，裤腰跟着右手越过膝部。双脚留在原处，屈膝时右手继续把裤腰带到脚踝，松开后回到腿上。镜头沿外侧肩膀接到第一人称。牛仔裤背面由弧形育克、后袋和弯曲后裆缝构成，裤腿沿真实膝部轮廓弯曲，后臀布片随两条裤管下移，到脚踝附近才落地堆叠。[下拉与提裤原速实录](./previews/v2/waistband-sync.gif) · [前倾落座版本对照](./previews/v2/forward-bend.gif) · [前倾落座实帧](./previews/v2/sit-lean.png) · [牛仔裤背面对照](./previews/v2/denim-back.png) · [坐下前的镜头原速对照](./previews/v2/entry-camera.gif) · [早期入座节奏对照](./previews/v2/sit-timing.gif) · [同一时刻的落脚对照](./previews/v2/footing-comparison.png) · [坐姿墙面新旧对照](./previews/v2/enclosure-comparison.png) · [入座半速回放](./previews/v2/entry-slow.gif)
2. 坐稳后，如果还没单独按过屏幕，向上或向下滑，右手先从膝上伸到脚边，抓住裤腰侧缝，再边起身边把裤腰提回腰间。松手后朝出口转身走开，镜头随合盖回到首页。镜头随伸手动作移到脚背上方。低头时能看到脚边的地面、植物或水纹随视角移动。这两种操作都不会增加当天次数。[伸手提裤同帧对照](./previews/v2/waistband-wall.gif) · [空蹲两种手势实录](./previews/v2/empty-options.mp4)
3. 坐实后轻哼并短震一次。按满 0.2 秒轻震一次，持续按住时只保留呼吸与发力声。松手落水时给一次中等力度的反馈，间隔不足 160 毫秒的震动合并为一次。擦拭、读报和冲水期间不震动。白色七分袖随手肘弯曲，手腕和双手从两侧搭在腿上。宽松衣摆落在两侧大腿中段，膝盖和鞋尖可见。左手沿用先前的握纸姿势，食指略微张开，指腹贴着纸卷。坐稳后仍能看到膝头与收在下方的小腿，双脚踩在拖鞋里。按下时右手以手背朝上的姿势攥拳，拇指收向食指掌侧，脚趾同时勾起，趾甲贴着趾尖向下转。按满 0.2 秒开始用力音效。松手时落水并记录一次努力。坐稳后连续十秒没有操作会挠腿。坐稳超过五分钟后偶尔短暂抖腿，有时会伸手揉大腿，两次动作之间双腿会静下来。[白 T 恤与坐姿对照](./previews/v2/soft-outfit.png) · [放松、勾趾和松手对照](./previews/v2/toe-curl.png) · [食指微张前后](./previews/v2/left-index.png) · [右手从放松到攥紧](./previews/v2/right-fist.png) · [握纸与腕部实帧](./previews/v2/paper-grip.png) · [握纸、勾脚趾与挠腿](./previews/v2/seated-actions.png)
4. 完成过一次点按或长按后再下滑，镜头降向拖鞋并摆动三次，随后回望并跟着便便升空。浮空时直接拖动，默认形态为标准成形，高度为最高档的三分之二。向上拖，顶层飞走。向下拖，新的一层从上方落到原有堆叠上。三档分别保留一层、两层和三层。向左拖逐渐变软，直至摊成一片。向右拖逐渐聚拢，回到成形。静置三秒后，便便会用短幅位移示意两个拖动方向。点便便确认后，它向上飞出，落在与所选形状一致的山脚。山脚着陆至蹲报出现的时长跟随选择的堆叠高度。一层用 4.5 秒，两层用 5.7 秒，三层用 6.9 秒。落地时用扬尘和阴影表现撞击，便便保持原有比例。镜头从山脚仰起后逐渐拉远，穿过人群与层云，到顶前减速。山尖逐渐虚化，同时下移直至完全退出画面。山顶的三行数字向上翻动，依次停在本次用时、努力次数、平均用力时长。全部落定后，成绩停留 4.5 秒。此时轻点屏幕任意位置可提前结束等待，数字翻动时的点击、长按和滑动均不会跳过。镜头沿同一条曲线回拉，山体等比缩小到确认造型时的原位。便便在相同机位静止 0.2 秒，从塑形时的高度自由下落，隔间和水面随镜头重新入画。落水后，手压下盖板并冲水。回到首页即可再次上滑掀盖，也可以点左上角的日历。[回拉与落水调整前后](./previews/v2/summit-ease-compare.gif) · [山尖虚化退场](./previews/v2/summit-peak-exit.gif) · [山景分镜](./previews/v2/summit-sequence.png)
5. 完成一轮记录后，首页左上角的马桶图标背后会出现缓慢旋转的金色光束，亮度随呼吸节奏变化。轻点场景里的马桶或再次点左上角马桶图标，[旋转光效](./previews/v2/calendar-rays.gif)熄灭，黄褐色纸张从盖缝飞出，双手捏住纸的下角，四周仍能看到当前隔间。纸面显示近 30 天的总次数、每个记录日的平均次数和常见形态。日期格显示当天最后一次所选形态，多次记录用 × 次数标注。

点声音图标可以静音，触感独立保留。松手、落到山脚和最后落水使用三种不同的接触声。扣盖时轻震，100 毫秒后冲水。空蹲返回仅合盖。日历只在接纸时轻震。换房时落地会触发轻震，每个场景各有一段短音，例如森林鸟鸣、溪水和爵士和弦。[带画面的实速演示](./previews/v2/audio-visit.mp4) · [日历试听](./previews/v2/paper-audition.wav) · [入座与用力试听](./previews/v2/effort-audition.wav) · [动作音效试听](./previews/v2/sound-demo.wav) · [14 个场景试听](./previews/v2/room-sounds.wav)

白 T 恤的领圈、肩袖与扎腰下摆随身体连贯变化，拖鞋横带有圆润厚度和内侧阴影。衣裤使用连续描边与明暗色带，消除碎线、齿状边和网格接缝。大腿、膝盖与小腿沿连续曲面衔接，坐姿保留膝弯。服装检查覆盖走近、拉裤、入座、用力、擦拭、提裤及朝出口离开。[衣物轮廓放大对照](./previews/v2/clothing-outline.png) · [腿部曲线对照](./previews/v2/legs-smooth.png) · [全流程服装画面](./previews/v2/outfit-motion.png) · [白 T 恤细节](./previews/v2/garment-shirt.png) · [牛仔裤侧面修正](./previews/v2/denim-side.png) · [拖鞋连续画面](./previews/v2/garment-slippers.png)

## 运行微信版

用微信开发者工具导入含 `project.config.json` 的**工程根目录**，使用有「轻松记录厕」开发权限的微信账号编译。首次打开默认在本机记录。小程序前端使用 Canvas 2D、WXML 和 WXSS，无需构建前端 npm 包。

当前工程已配置小程序 AppID 与体验云环境。迁移到其他微信账号或云环境时，需更新 `project.config.json` 与 `miniprogram/services/config.js`，并部署 `visitHistory` 云函数、集合和索引。[微信云开发部署及真机验证](./docs/cloud.md)

## 记录口径

- 如厕时长从上滑开盖计至便便升到半空。等待、编辑和确认形态的时间独立于如厕时长。完成确认后保存本次记录。每次按满 0.2 秒再松手计一次有效努力。
- 日历按北京时间结束日归档。每周从周一开始。短时切后台会保留本次计时，未完成的按压会取消。
- 个人日均按近 30 天总次数除以有记录的天数。每次完成的记录都计入个人日历。

## 验证与预览生成

项目根目录运行 `node --test` 验证流程、页面事件和云端并发逻辑。运行 `node scripts/build-demo.js` 可重新生成独立浏览器预览。`node scripts/check-demo.js` 使用 Playwright 和 Chromium 验证整套手势、结算、重开后的日历与手机宽度，并拍摄界面截图。[镜头取样与设备验收说明](./docs/acceptance.md)
