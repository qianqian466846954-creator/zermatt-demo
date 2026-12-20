# 素材及权利核对表

## 公开使用尚待确认

|包内文件|来源与处理|未确认事项|
|---|---|---|
|public/piano.m4a、public/wait.wav|[Animenz《Call of Silence》钢琴演奏](https://www.bilibili.com/video/BV1VW4y1t7XU/)，完整录音约 365.14 秒，等待段为 14.62 秒循环，触发时从 96.216 秒起与完整音轨交叉淡化，109.516 秒重音对应月亮完全展开|未核实作品、编曲、演奏录音与游戏同步使用、公众传播及仓库再分发的权利。来源链接沿用原工程，复核时页面要求验证码。|
|public/arc.wav|[《魔法阵音效》](https://www.bilibili.com/video/BV11pByBfEgx/)，12.25 秒编辑版，含交叉淡化、反向收束|来源页注明「仅供参考，非商用」，仅把 CodiVFX 标为视频来源。未取得音效的改编、游戏同步、公开传播及再分发授权。|

## 已核对的来源与义务

|文件|来源及适用条件|
|---|---|
|public/input/Zermatt-Matterhorn-Terrain.glb|本地制作的网格。高程基于 [Copernicus WorldDEM-30](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf#page=23)，使用经修改数据条款。保留来源、免责、不得暗示背书并向再分发者传递条款。完整声明在 public/credits.html。内嵌正射影像同下。|
|public/input/valley.jpg、summit.jpg|[SWISSIMAGE](https://www.swisstopo.admin.ch/en/orthoimage-swissimage-10) 航片，©swisstopo。[瑞士开放地理数据条款](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices) 允许处理与分发，必须注明来源。|
|public/input/Zermatt-Town-Buildings.glb|©swisstopo，基于 [swissBUILDINGS3D 2.0 §1.8](https://www.swisstopo.admin.ch/dam/de/sd-web/znghVfuPeEHv/swissBUILDINGS3D20-ProdInfo-DE.pdf#page=5)，地理数据来源与声明同上。|
|public/input/kloofendal_48d_partly_cloudy_puresky_4k.hdr、rock_boulder_dry.jpg、aerial_grass_rock.jpg、rocky_terrain_02.jpg|[Poly Haven CC0](https://polyhaven.com/license)，每个原始条目均在署名页列出。|
|public/input/moon.png|工程记录为 [NASA SVS CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) 衍生色彩图。Ernie Wright，NASA/GSFC/Arizona State University，LRO/LROC。[SVS FAQ](https://science.nasa.gov/svs/svs-faq/) 说明未另行标注的内容可重用和分发。须注意第三方权利与不得暗示背书。沿用已有转换图，未独立复原从原始文件到 PNG 的转换过程。|
|src/soil.wav|[Sadiquecat，Freesound 802067](https://freesound.org/people/Sadiquecat/sounds/802067/)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。切片、均衡和淡化后内联到脚本。|
|src 下的穿梭、镜头光学、碎屑、风声等改编代码及工作流|[norio / tokyo-platform](https://github.com/norio/tokyo-platform/tree/66be30773d9e396975f0b93f82faf935b3d9e141)，MIT。保留 LICENSE 和 public/norio-MIT.txt。|
|Three.js 0.187.0 与附加加载器|MIT。保留 public/three-MIT.txt，Vite 另生成 bundled-licenses.txt。构建工具和浏览器不随包分发。|

游戏内「©swisstopo · 来源」链接可打开全部说明。除已列录音和图像外，草木、岩层、萤火虫、流星和金光由场景程序生成。素材文件摘要见 assets.json。

## iOS 低分辨率副本

- `public/ios/valley.png` 和 `summit.jpg` 为上列 SWISSIMAGE 航片的缩小副本，©swisstopo。林地分布继续使用原采样尺寸。
- `public/ios/sky.hdr` 为上述 Poly Haven 天空的线性平均缩小副本，另外三张地面材质沿用对应的 Poly Haven 原图，均为 CC0。音轨、GLB 与其他贴图均沿用主版。

## 摘月手部

右前臂与手取自 pixiv VRoid Project 的 AvatarSample_L.vrm，修改了手部比例、指腹、指甲、姿态和材质。public/luna.bin 仅含游戏所用的六组姿态数据及许可设置。原作和改编数据均适用 [VRM Public License 1.0](https://vrm.dev/licenses/1.0/) 与 [pixiv 的使用条件](https://vroid.pixiv.help/hc/en-us/articles/4402394424089)，不纳入 MIT 或 CC0。允许修改和免费再分发，请保留许可设置。不得收费再分发示例数据、用于角色创建服务、暗示背书或用于过度色情、过度暴力、政治宗教、反社会或仇恨用途。原始 VRM 的 SHA-256 与许可字段见数据末尾 VRM-LICENSE-SETTINGS。月面沿用上表所列 NASA SVS 色彩图。
