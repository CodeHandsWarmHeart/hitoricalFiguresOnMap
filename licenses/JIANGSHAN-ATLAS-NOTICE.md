# 江山时序历史地图与人物数据来源说明

本项目的以下内容派生自 [DeanChensj/jiangshan-map](https://github.com/DeanChensj/jiangshan-map)：

- `data/atlas/` 中从完整 JS 快照 `polities` 提取的政权 GeoJSON 要素与朝代阶段索引；
- `js/map/historical-atlas.js` 中与上游阶段表一致的年份解析规则；
- 部分人物生平简介、别名、生卒年、人物关系链接、大事记坐标和详细行迹；
- 页面上的“历史疆域：江山时序”署名。

上游固定版本：`2e621f3f3831dc5ca4d12399e9f0de08b8f05a03`  
上游许可证：GNU General Public License v3.0（见 `jiangshan-map-GPL-3.0.txt`）  
本项目对应源代码：<https://github.com/CodeHandsWarmHeart/hitoricalFiguresOnMap>

## 数据筛选与排除

导入脚本：`scripts/import-jiangshan.mjs`。

仅保留上游 GeoJSON 中同时满足以下条件的要素：

- `properties.role` 为 `main`、`rival`、`secondary` 或 `protectorate`；
- 没有 `properties.category`。

明确排除：

- 所有 `prefectures`、`regions` 及带 `category` 的郡、州、府、路等政区边界；这些图层源自 CHGIS / Robert M. Hartwell 数据，上游要求不得再分发；
- `role=neighbor` 的周边政权/部族要素；
- 上游完整应用、音频、图片、地形瓦片、搜索索引及其他未使用资源。

因此，本项目发布的历史疆域包不包含 CHGIS 府级边界，也不代表上游完整地图产品。

## 其他运行时依赖

- ECharts 5.5.0，Apache License 2.0；本地文件为 `js/vendor/echarts.min.js`，许可证见 `echarts-5.5.0-LICENSE.txt`。该依赖不属于江山时序的 GPL 数据或代码。

## 其他上游来源（由江山时序项目注明）

- [aourednik/historical-basemaps](https://github.com/aourednik/historical-basemaps)，GPL-3.0；
- China Historical GIS (CHGIS) 与 Robert M. Hartwell 中国历史 GIS 数据：仅作为上游原始研究背景，本项目未复制或再分发其 `category` 政区图层。

历史疆域为示意性复原，可能存在争议、简化或年代误差，不作为精确测绘、国界或权威历史结论依据。

## 许可义务

依据 GPL-3.0，复制、修改和分发上述衍生内容时，必须保留版权与许可声明，并向接收者提供本项目对应完整源代码。本项目中由原站点独立创作的第一人称事件、图片和时间轴代码，如与 GPL 代码组合分发，也应遵循 GPL-3.0 的衍生作品要求；具体授权以各文件原始声明为准。
