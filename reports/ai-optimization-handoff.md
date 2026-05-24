# AI Optimization Handoff

更新日期：2026-05-24

## 1. 任务背景

当前用户的核心诉求不是继续堆功能，而是把 `wxwordtool` 从“能跑的原型”优化成“结构清楚、结果更稳、页面更像正式产品”的状态。

本轮已经完成两条主线的第一阶段：

1. 质量治理基线落地
2. 移动端主要页面的文案和排版统一优化

下一位 AI 接手时，不要从“新增功能”切入，优先继续做：

1. 词库内容质量
2. 生成结果质量
3. 页面一致性与视觉 polish
4. 真实验证而不是只看脚本 PASS

## 2. 当前项目状态

### 2.1 已完成的内容

- 新增质量基线文档：
  - [QUALITY_BASELINE.md](D:/programss/wxwordtool/docs/QUALITY_BASELINE.md)
- 新增核心样例集：
  - [core-inputs.json](D:/programss/wxwordtool/quality-fixtures/core-inputs.json)
- 新增词库产品质量审计：
  - [audit-lexicon-product-quality.js](D:/programss/wxwordtool/scripts/audit-lexicon-product-quality.js)
- 新增词库质量测试：
  - [lexicon-product-quality-tests.js](D:/programss/wxwordtool/tests/lexicon-product-quality-tests.js)
- 新增 npm 脚本：
  - `npm run quality:lexicon`
  - `npm run quality:test`
  - `npm run quality:gate`

### 2.2 UI 已优化的页面

- 首页：
  - [home-screen.tsx](D:/programss/wxwordtool/apps/mobile/src/features/records/home-screen.tsx)
- 结果详情页：
  - [record-detail-screen.tsx](D:/programss/wxwordtool/apps/mobile/src/features/records/record-detail-screen.tsx)
- 词汇详情页：
  - [word-detail-screen.tsx](D:/programss/wxwordtool/apps/mobile/src/features/records/word-detail-screen.tsx)
- 学习页：
  - [learning-screen.tsx](D:/programss/wxwordtool/apps/mobile/src/features/learning/learning-screen.tsx)
- 历史记录页：
  - [library-screen.tsx](D:/programss/wxwordtool/apps/mobile/src/features/records/library-screen.tsx)
- 日志页：
  - [logs-screen.tsx](D:/programss/wxwordtool/apps/mobile/src/features/logs/logs-screen.tsx)
- 脑图页：
  - [mindmap-screen.tsx](D:/programss/wxwordtool/apps/mobile/src/features/mindmap/mindmap-screen.tsx)
- 导航标题与基础控件风格：
  - [_layout.tsx](D:/programss/wxwordtool/apps/mobile/app/_layout.tsx)
  - [theme.ts](D:/programss/wxwordtool/apps/mobile/src/ui/theme.ts)
  - [sacred-components.tsx](D:/programss/wxwordtool/apps/mobile/src/ui/sacred-components.tsx)

### 2.3 目前验证结果

- `npm run typecheck --workspace @wxwordtool/mobile`
  - 通过
- `npm run quality:lexicon`
  - 失败
- `npm run quality:test`
  - 失败

最新质量报告：

- [lexicon-product-quality.md](D:/programss/wxwordtool/reports/lexicon-product-quality.md)

报告里的关键信息：

- 词库总量：`15003` 词
- 短语总量：`4056`
- 主题总量：`125`
- 已分类词条：`2011`
- 分类覆盖率：`13.40%`
- 地名引用类：`0`
- 专名式拼音：`0`
- 禁止词命中：`0`
- 禁止释义命中：`0`

结论：

- “脏词条 / 地名 / 成人 / 粗俗 / 暴力”第一轮过滤已经起效
- 但“有产品分类的词还太少”，这是当前最大硬伤

## 3. 已做过的词库修复

### 3.1 构建脚本已加入的规则

文件：

- [build-offline-dictionary.js](D:/programss/wxwordtool/scripts/build-offline-dictionary.js)

已经加入：

1. 禁止词过滤
2. 成人/粗俗/排泄/暴力 gloss 过滤
3. `see 某县/某市` 这类地名引用过滤
4. 专名式大写拼音过滤
5. 基于主题目录、补充词、六级子主题、英文 tokens 的分类推断

### 3.2 已补充的高频词

文件：

- [cet-high-frequency-supplements.js](D:/programss/wxwordtool/scripts/cet-high-frequency-supplements.js)

本轮新增过的方向包括：

- `数字`
- `算法`
- `绿色`
- `绿色金融`
- `心理`
- `食品`
- `金融`

### 3.3 已补充的主题目录

文件：

- [cet-theme-catalog.js](D:/programss/wxwordtool/packages/domain/src/generator/cet-theme-catalog.js)

本轮新增过：

- `绿色金融`
- `食品安全`
- `文化交流`

## 4. 当前剩余问题

### 4.1 词库问题

当前最主要的问题不是脏词，而是：

1. `raw-dictionary` 词仍然太多
2. `product-candidate` 占比不够
3. 部分分类推断过于宽松，仍有错分
4. 主题相关词不够密，导致某些主题虽然能生成，但候选质量还不稳定

### 4.2 生成结果问题

生成器仍然偏胖，核心文件：

- [generator.ts](D:/programss/wxwordtool/apps/mobile/src/features/records/generator.ts)

现状：

1. 核心逻辑仍主要在移动端 feature 层
2. 规则、补丁、回退策略混在一起
3. 结果质量依旧可能出现：
   - 解释像模板拼接
   - 主题相关性不够强
   - 同类词过密

### 4.3 UI 问题

虽然主要页面已经统一了一轮，但还存在：

1. 脑图模板命名仍偏开发态
2. 某些小组件的信息密度仍有点挤
3. 还没有做真机截图回看
4. 还没有系统处理字号、换行、长文本溢出

## 5. 下一位 AI 的优先顺序

建议严格按这个顺序做，不要跳：

### 第一步：继续提升词库分类覆盖率

目标：

- 把分类覆盖率从 `13.40%` 提升到至少 `40%+`

建议动作：

1. 在 [build-offline-dictionary.js](D:/programss/wxwordtool/scripts/build-offline-dictionary.js) 里继续增强 `inferProductCategory`
2. 基于以下维度补分类：
   - CET 主题 anchor
   - `CATEGORY_SUPPLEMENT_GROUPS`
   - 高质量英文 token 对应表
   - 词面字形匹配
3. 对明显不适合默认词库但不属于脏词的词，考虑继续过滤，而不是保留成 `raw-dictionary`

### 第二步：让 `quality:lexicon` 先过

当前未过原因主要是：

1. `category-coverage-too-low`

先不要急着改测试阈值，优先提升词库本身。

### 第三步：收缩生成器职责

目标：

- 让 [generator.ts](D:/programss/wxwordtool/apps/mobile/src/features/records/generator.ts) 逐步变薄

建议动作：

1. 把候选词召回和评分逐步迁到 `packages/domain`
2. 移动端只负责：
   - 调用
   - 组装展示结构
   - 页面交互

### 第四步：补一轮真机视觉检查

重点页面：

1. 首页
2. 结果页
3. 词汇详情页
4. 学习页
5. 脑图页

重点看：

1. 长标题是否换行自然
2. 短语卡片是否拥挤
3. 按钮行在窄屏下是否挤爆
4. Badge 是否过多

## 6. 建议使用的命令

### 质量相关

```powershell
npm run quality:lexicon
npm run quality:test
npm run quality:gate
```

### 词库重建

```powershell
npm run build:offline-dictionary
```

### 类型检查

```powershell
npm run typecheck --workspace @wxwordtool/mobile
```

## 7. 注意事项

1. 当前目录不是 git 仓库，不要假设能用 `git status` 管理改动。
2. 不要重新把被过滤掉的脏词条放回默认词库。
3. 不要通过放宽测试门槛来“制造通过”。
4. 如果继续改 UI，优先维持本轮已经建立的风格：
   - 更克制的圆角
   - 面板式层级
   - 中文优先
   - 少用挤在一起的 chip

## 8. 接手时建议先读的文件

按顺序看：

1. [QUALITY_BASELINE.md](D:/programss/wxwordtool/docs/QUALITY_BASELINE.md)
2. [lexicon-product-quality.md](D:/programss/wxwordtool/reports/lexicon-product-quality.md)
3. [build-offline-dictionary.js](D:/programss/wxwordtool/scripts/build-offline-dictionary.js)
4. [cet-theme-catalog.js](D:/programss/wxwordtool/packages/domain/src/generator/cet-theme-catalog.js)
5. [cet-high-frequency-supplements.js](D:/programss/wxwordtool/scripts/cet-high-frequency-supplements.js)
6. [generator.ts](D:/programss/wxwordtool/apps/mobile/src/features/records/generator.ts)
7. [record-detail-screen.tsx](D:/programss/wxwordtool/apps/mobile/src/features/records/record-detail-screen.tsx)

## 9. 一句话交接结论

这个项目已经从“页面和词库都很乱”推进到“主界面基本可看、脏词清掉一批、质量门禁建立起来”，但真正决定是否能继续变好的关键点，已经收缩为一句话：

**继续把词库从大而杂，推进到更像学习产品的高质量可控词库。**
