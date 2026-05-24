# wxwordtool 移动端目标架构蓝图

## 文档定位

- 文档类型：目标架构蓝图
- 上游文档：[mobile-app-migration-plan.md](/D:/programss/wxwordtool/mobile-app-migration-plan.md)
- 配套文档：[mobile-migration-task-list.md](/D:/programss/wxwordtool/mobile-migration-task-list.md)
- 用途：指导目录设计、模块接口设计、数据流设计、存储设计、导出设计

---

## 1. 架构目标

目标不是“把小程序页面翻译成 React Native”，而是建立一套新的、可维护的、低平台耦合的移动端架构。

这套架构必须满足：

- App 主链路离线可用
- 核心逻辑平台无关
- 本地存储为真源
- 导出能力端侧优先
- 云端是可选增强层，而不是主依赖

---

## 2. 总体架构

```mermaid
flowchart TD
    UI[Expo Router Screens]
    VM[ViewModel / Feature Controllers]
    APP[Application Services]
    DOMAIN[Shared Domain Core]
    DB[(SQLite)]
    FILES[File System]
    EXPORT[Export Engine]
    REMOTE[Optional Sync / Export API]

    UI --> VM
    VM --> APP
    APP --> DOMAIN
    APP --> DB
    APP --> FILES
    APP --> EXPORT
    APP --> REMOTE
```

### 分层说明

#### UI 层

- 负责展示和交互
- 不直接处理词典查询
- 不直接处理数据库细节

#### Feature / ViewModel 层

- 负责把 UI 动作转成业务调用
- 管理页面局部状态
- 聚合展示数据

#### Application Service 层

- 负责业务编排
- 连接 domain、repository、export、remote
- 不关心具体页面表现

#### Domain 层

- 纯业务规则
- 纯 TypeScript
- 无平台 API

#### Infrastructure 层

- SQLite
- File System
- Share / Print
- Optional API

---

## 3. 目标目录结构

```text
wxwordtool/
├─ apps/
│  └─ mobile/
│     ├─ app/
│     │  ├─ _layout.tsx
│     │  ├─ index.tsx
│     │  ├─ library.tsx
│     │  ├─ record/
│     │  │  └─ [id].tsx
│     │  └─ mindmap/
│     │     └─ [recordId].tsx
│     ├─ src/
│     │  ├─ features/
│     │  │  ├─ record-editor/
│     │  │  ├─ record-list/
│     │  │  ├─ phrase-generator/
│     │  │  └─ mindmap-editor/
│     │  ├─ services/
│     │  ├─ storage/
│     │  ├─ export/
│     │  ├─ ui/
│     │  ├─ hooks/
│     │  └─ store/
│     ├─ assets/
│     ├─ package.json
│     └─ tsconfig.json
├─ packages/
│  ├─ domain/
│  │  ├─ src/
│  │  │  ├─ generator/
│  │  │  ├─ mindmap/
│  │  │  ├─ records/
│  │  │  ├─ schemas/
│  │  │  ├─ adapters/
│  │  │  └─ index.ts
│  │  ├─ tests/
│  │  └─ package.json
│  └─ dictionary-data/
│     ├─ generated/
│     ├─ scripts/
│     └─ package.json
├─ tools/
│  └─ dictionary-builder/
└─ archive/
   └─ versions/
```

---

## 4. 包与模块职责

## 4.1 `apps/mobile`

### 职责

- 承载所有移动端页面
- 实现平台适配
- 不实现核心业务规则

### 禁止项

- 不在页面中直接写词典查询逻辑
- 不在页面中直接操作 SQLite SQL
- 不在页面中直接拼接导出文件

## 4.2 `packages/domain`

### 职责

- 承载纯业务规则
- 提供统一数据模型
- 提供生成、编辑、布局、校验逻辑

### 允许内容

- 纯 TypeScript
- 纯函数
- schema
- adapter
- domain test

### 禁止内容

- `wx.*`
- `expo-*`
- React 组件
- SQLite 驱动
- HTTP 客户端

## 4.3 `packages/dictionary-data`

### 职责

- 承载移动端词典产物
- 承载主题目录、索引、生成辅助数据

## 4.4 `tools/dictionary-builder`

### 职责

- 把原始 `cedict_ts.u8.gz` 转为移动端可消费产物
- 提供词典裁剪和构建脚本

---

## 5. 数据模型

## 5.1 统一业务模型

```ts
export type PhraseRecord = {
  id: string;
  center: PhraseCenter;
  groups: PhraseGroup[];
  isCollected: boolean;
  createdAt: string;
  updatedAt: string;
  meta: PhraseRecordMeta;
};

export type PhraseCenter = {
  chinese: string;
  pinyin: string;
  hint: string;
};

export type PhraseGroup = {
  id: string;
  title: string;
  items: PhraseItem[];
};

export type PhraseItem = {
  id: string;
  text: string;
  pinyin?: string;
  note: string;
};

export type PhraseRecordMeta = {
  sourceMode: string;
  matchedTheme: string;
  dictUsed: boolean;
  exactMatch?: boolean;
};
```

## 5.2 Mindmap 模型

```ts
export type MindmapDraft = {
  version: number;
  recordId: string;
  templateId: string;
  rootId: string;
  nodes: MindmapNode[];
  updatedAt: string;
};

export type MindmapNode = RootNode | GroupNode | WordNode;
```

要求：

- `MindmapDraft` 与页面无关
- 布局只读 `draft + template`
- 导出层只读布局结果，不回写业务数据

## 5.3 旧模型兼容层

旧模型字段：

- `globalCenter.chinese`
- `globalCenter.english1`
- `globalCenter.english2`
- `group.groupCenter`
- `relatedWords[].word`
- `relatedWords[].pinyin`
- `relatedWords[].note`

兼容层职责：

- 迁移旧记录
- 读取旧记录
- 把旧数据映射到新模型

新模块中禁止继续直接传播旧字段名。

---

## 6. 存储架构

## 6.1 SQLite 逻辑模型

### `phrase_records`

```sql
CREATE TABLE phrase_records (
  id TEXT PRIMARY KEY,
  center_chinese TEXT NOT NULL,
  center_pinyin TEXT NOT NULL,
  center_hint TEXT NOT NULL,
  groups_json TEXT NOT NULL,
  is_collected INTEGER NOT NULL DEFAULT 0,
  meta_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

### `mindmap_drafts`

```sql
CREATE TABLE mindmap_drafts (
  record_id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL,
  draft_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

### `exports`

```sql
CREATE TABLE exports (
  id TEXT PRIMARY KEY,
  record_id TEXT NOT NULL,
  type TEXT NOT NULL,
  file_uri TEXT NOT NULL,
  created_at TEXT NOT NULL
);
```

## 6.2 Repository 边界

### `PhraseRecordRepository`

需要提供：

- `getById(id)`
- `list({ collectedOnly, search, limit, offset })`
- `save(record)`
- `toggleCollect(id, nextValue)`
- `delete(id)`

### `MindmapDraftRepository`

- `getByRecordId(recordId)`
- `save(draft)`
- `deleteByRecordId(recordId)`

### `ExportRepository`

- `saveExport(meta)`
- `listByRecordId(recordId)`

---

## 7. 生成引擎架构

## 7.1 当前依赖拆分

当前 `generator-core` 混合了：

- 词典加载
- 主题元数据
- 候选召回
- 候选打分
- 结果组装

迁移后要拆成：

```text
generator/
├─ normalize-query.ts
├─ theme-meta.ts
├─ candidate-score.ts
├─ candidate-pool.ts
├─ build-groups.ts
├─ build-record.ts
└─ dictionary-repository.ts
```

## 7.2 生成流程

```mermaid
flowchart LR
    INPUT[Chinese Query]
    NORMALIZE[Normalize Query]
    THEME[Resolve Theme Metadata]
    DICT[Dictionary Repository]
    CANDIDATES[Candidate Pool]
    SCORE[Rank / Filter]
    GROUPS[Build 5 Groups]
    RECORD[Build PhraseRecord]

    INPUT --> NORMALIZE --> THEME
    THEME --> DICT
    NORMALIZE --> DICT
    DICT --> CANDIDATES --> SCORE --> GROUPS --> RECORD
```

## 7.3 DictionaryRepository 接口

```ts
export interface DictionaryRepository {
  getExactEntries(word: string): Promise<DictionaryEntry[]>;
  searchByWord(text: string): Promise<DictionaryEntry[]>;
  searchByToken(token: string): Promise<DictionaryEntry[]>;
  searchBySubstring(text: string): Promise<DictionaryEntry[]>;
}
```

实现要求：

- Domain 层只依赖接口
- SQLite / JSON 具体实现放到 `apps/mobile/src/services/` 或 `packages/dictionary-data`

---

## 8. 应用服务层设计

## 8.1 服务清单

### `GeneratePhraseRecordService`

职责：

- 校验输入
- 调用 domain 生成器
- 生成完整 `PhraseRecord`
- 持久化
- 更新当前记录状态

### `ListPhraseRecordsService`

职责：

- 读取历史/收藏
- 做排序、筛选、搜索

### `UpdatePhraseRecordService`

职责：

- 更新中心词、组标题、词项
- 统一更新时间
- 持久化

### `ToggleCollectService`

职责：

- 切换收藏状态
- 同步更新列表数据

### `LoadMindmapDraftService`

职责：

- 优先读草稿
- 没有草稿时由记录生成初始 draft

### `ExportPhraseRecordService`

职责：

- 将记录导出为 HTML/PDF
- 管理导出文件路径

### `ExportMindmapService`

职责：

- 接收当前 draft
- 生成图片
- 可选生成 PDF

---

## 9. UI 架构

## 9.1 路由层

使用 Expo Router：

- `/`：首页
- `/library`：历史与收藏
- `/record/[id]`：详情页
- `/mindmap/[recordId]`：脑图页

## 9.2 组件层

### 基础组件

- `Button`
- `Input`
- `Card`
- `Badge`
- `ListItem`
- `Section`
- `ModalSheet`
- `EmptyState`
- `ErrorState`
- `LoadingBlock`

### 业务组件

- `PhraseRecordCard`
- `PhraseGroupCard`
- `PhraseItemRow`
- `RecordHeader`
- `TemplateSelector`
- `MindmapStage`
- `MindmapNodeEditor`

## 9.3 页面与 Feature 解耦

页面只负责：

- 路由参数
- 页面布局
- 组合 feature 组件

Feature 负责：

- 业务动作
- 表单状态
- 业务状态切换

---

## 10. Mindmap 架构

## 10.1 核心原则

- 布局计算由共享 domain 提供
- 渲染层只消费 layout result
- 节点拖拽只修改 offset，不直接改基础结构

## 10.2 渲染输入输出

### 输入

- `MindmapDraft`
- `TemplateConfig`
- viewport 尺寸

### 输出

- stage size
- flat nodes
- edge segments
- export layout data

## 10.3 推荐实现

### V1

- `react-native-svg`
- 优势：简单、直观、导出思路明确

### V2

- 如性能或交互不够，再切到 `Skia`

## 10.4 导出链路

```mermaid
flowchart TD
    DRAFT[Mindmap Draft]
    LAYOUT[Compute Layout]
    RENDER[Render to SVG/Canvas]
    IMAGE[Export PNG]
    PDF[Optional PDF]
    SHARE[Share / Save]

    DRAFT --> LAYOUT --> RENDER --> IMAGE --> SHARE
    IMAGE --> PDF --> SHARE
```

---

## 11. 导出架构

## 11.1 记录导出

### 第一阶段

- HTML
- PDF
- 图片分享

### 第二阶段

- 可选 `.docx`
- 不放在主链路

## 11.2 导出模块目录

```text
apps/mobile/src/export/
├─ record-html-exporter.ts
├─ record-pdf-exporter.ts
├─ mindmap-image-exporter.ts
├─ mindmap-pdf-exporter.ts
└─ share-export-file.ts
```

## 11.3 导出接口

```ts
export interface RecordExporter {
  exportHtml(record: PhraseRecord): Promise<ExportFile>;
  exportPdf(record: PhraseRecord): Promise<ExportFile>;
}

export interface MindmapExporter {
  exportImage(draft: MindmapDraft): Promise<ExportFile>;
  exportPdf?(draft: MindmapDraft): Promise<ExportFile>;
}
```

---

## 12. 状态管理设计

## 12.1 Zustand store 划分

### `useRecordStore`

- currentRecordId
- currentRecord
- loadRecord
- saveRecord
- toggleCollect

### `useLibraryStore`

- history
- favorites
- loadHistory
- loadFavorites
- search

### `useMindmapStore`

- activeDraft
- selectedNodeId
- activeTemplateId
- loadDraft
- saveDraft
- updateNode
- addChild
- deleteNode

### `useUiStore`

- loading states
- toasts
- modal states

## 12.2 原则

- 持久化数据状态尽量由 service + repository 管
- store 只做前端态与页面可用态
- 不把词典原始数据堆进 Zustand

---

## 13. 测试架构

## 13.1 测试层次

### Domain tests

- buildRecord
- candidate filtering
- CET coverage
- mindmap layout
- node sanitization

### App service tests

- record save / update / toggle collect
- draft load / save
- export metadata flow

### UI tests

- 页面基本渲染
- 关键交互

## 13.2 回归用例

- “健康”生成结果稳定
- “教育”不出现机构噪声
- “学习”不出现平台噪声
- 收藏后历史页状态同步
- 编辑词项后详情页和脑图页同步

---

## 14. 远端同步预留架构

第一阶段不需要，但架构上要预留接口。

```ts
export interface RemoteSyncGateway {
  pushRecord(record: PhraseRecord): Promise<void>;
  pullRecords(): Promise<PhraseRecord[]>;
  pushDraft(draft: MindmapDraft): Promise<void>;
}
```

约束：

- 远端同步只能是可插拔层
- 不能把 domain 层重新绑死到远端 API

---

## 15. 安全与成本约束

## 15.1 安全约束

- 本地数据库不存无必要敏感信息
- 导出文件路径可控
- 不信任外部文件路径输入
- 所有导出文件都由 app 自己生成

## 15.2 成本约束

- 第一阶段不依赖微信云开发
- 不引入必须在线运行的生成接口
- 导出能力端侧优先

---

## 16. 架构冻结点

以下项目在对应阶段结束后需要冻结：

### M1 冻结

- 统一数据模型
- 共享包边界

### M3 冻结

- SQLite schema
- repository 接口

### M4 冻结

- 词典产物格式
- generator service 接口

### M5 冻结

- Mindmap 渲染方案
- 导出图片接口

---

## 17. 实施顺序

必须遵守下面顺序：

1. 先建共享模型
2. 再建 repository 接口
3. 再建 app service
4. 再建页面 UI
5. 最后补导出和同步

如果反过来做，会导致：

- 页面与数据模型重复绑定
- 平台适配逻辑扩散
- 后续返工成本上升

---

## 18. 完成定义

当以下条件同时成立时，这套目标架构视为已真正落地：

- `packages/domain` 成为业务逻辑唯一真源
- `apps/mobile` 只承载平台适配与 UI
- 记录、收藏、草稿、导出均已本地化
- 生成主链路脱离微信云函数
- Mindmap 在移动端可编辑、可导出
- 架构文档与代码结构一致
