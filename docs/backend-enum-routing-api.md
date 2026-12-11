# 枚举映射随路由批量提交 —— 后端接口变更说明

> 面向：modsrv 后端
> 前端：PCManagement 设备配置 → 物模型点位 → 路由（Routing）表
> 基于：后端已提供的「产品/点位/enum-data/action enum_key」接口说明

## 1. 背景

前端交互已定：**枚举实际值（`enumData[].value`）在路由表编辑中配置**。枚举行左侧有展开箭头，展开后按 `Label: [Device Value]` 编辑，和路由一起 **Edit → Submit / Cancel**。

当前后端只提供逐点位的 `PUT .../{measurements|actions}/{point_id}/enum-data`，前端只能「先 `PUT /routing`，再逐点 `PUT enum-data`」，存在三个问题：

| 问题 | 说明 |
|---|---|
| 校验依赖顺序 | A 点枚举值合法性依赖绑定类型（C 只接受 0/1）。同一次编辑把绑定 C→A、值改成 `22`，分开提交时会按旧绑定误判 422，或出现「路由已生效、枚举被拒」的不一致状态 |
| 非原子 | 路由成功、第 N 个点枚举失败时，前 N-1 个已保存，无法回滚 |
| 错误无法定位 | 只有 `error.message` 文本，前端无法标红到具体点位/选项 |

**目标：路由 + 枚举映射一次请求、同一事务、基于新路由统一校验，任一失败整体不通过，并返回可定位的字段错误。**

## 2. 变更清单

| # | 接口 | 变更 | 优先级 |
|---|---|---|---|
| 1 | `PUT /api/instances/{id}/routing` | 请求体新增对象形式，携带 `enumData`；同事务校验/写入 | **必须** |
| 2 | 同上（422） | 使用 `field_errors` 返回可定位错误 | **必须** |
| 3 | `POST /api/instances/{id}/routing/validate` | 接受与 #1 相同请求体，只校验不写入 | 建议 |
| 4 | `GET /api/instances/{id}/data` | 枚举点可选返回 key，与 WebSocket 一致 | 可选 |

已有接口 **保持不变**：`/api/products`、`/points`、单点查询、单点 `PUT .../enum-data`、`POST .../action`（`enum_key` / `value` 二选一）、WebSocket 推数字 key。

## 3. 详细设计

### 3.1 `PUT /api/instances/{id}/routing` 支持枚举映射（必须）

#### 请求体（两种形式，向后兼容）

**旧形式（不变）**：数组，仅路由。

```json
[
  { "point_type": "A", "point_id": 1, "channel_id": 2, "channel_point_id": 5, "four_remote": "C", "enabled": true }
]
```

**新形式**：对象。

```json
{
  "routing": [
    { "point_type": "A", "point_id": 1, "channel_id": 2, "channel_point_id": 8, "four_remote": "A", "enabled": true }
  ],
  "enumData": [
    { "point_type": "M", "point_id": 3, "enumData": [{ "key": "1", "value": "0" }, { "key": "2", "value": "22" }] },
    { "point_type": "A", "point_id": 1, "enumData": [{ "key": "1", "value": "22" }] },
    { "point_type": "A", "point_id": 2, "enumData": [] }
  ]
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `routing` | `RoutingRequest[]`，可省略或 `[]` | 与旧数组元素完全一致 |
| `enumData` | 数组，可省略或 `[]` | 本次修改了枚举映射的点位 |
| `enumData[].point_type` | `"M"` \| `"A"` | P 点不在此接口处理 |
| `enumData[].point_id` | number | 产品点位 ID |
| `enumData[].enumData` | `{ key: string, value: string }[]` | 该点位**整套**实例覆盖值 |

Rust 侧建议（serde untagged 兼容两种形式）：

```rust
#[derive(Deserialize)]
#[serde(untagged)]
pub enum InstanceRoutingUpdate {
    Legacy(Vec<RoutingRequest>),
    WithEnum {
        #[serde(default)]
        routing: Vec<RoutingRequest>,
        #[serde(default, rename = "enumData")]
        enum_data: Vec<PointEnumDataUpdate>,
    },
}

#[derive(Deserialize)]
pub struct PointEnumDataUpdate {
    pub point_type: String,          // "M" | "A"
    pub point_id: u32,
    #[serde(rename = "enumData")]
    pub enum_data: Vec<EnumValueOverride>, // { key, value }
}
```

#### 语义

- `enumData` 中出现的点位：与单点 `PUT .../enum-data` 相同——**整套替换**；省略的选项恢复模板值；`[]` 清除该点全部覆盖。
- `enumData` 中未出现的点位：枚举覆盖不动。
- `routing` 与 `enumData` 可以各自为空（例如只改枚举、不改路由）；两者都为空返回 200 无操作或 400 均可，前端不会发送空请求。
- `value` 前后空白由后端 trim；前端只提交非空值（空 = 未配置 = 不提交该 key）。

#### 处理流程（同一个 SQLite 事务）

1. 加载实例、产品模板、现有路由、现有枚举覆盖。
2. 在内存中应用 `routing` 变更，得到**新路由视图**。
3. 在内存中应用 `enumData` 变更，得到**新枚举视图**（覆盖值 ∪ 模板值）。
4. 基于新视图做全部校验（见 3.2），**收集全部错误，不在第一个错误处返回**。
5. 有任何错误 → 回滚，返回 422 + `field_errors`。
6. 全部通过 → 写路由表、写枚举覆盖表 → 提交事务 → 触发路由/缓存重载（与现有路由更新一致，含 WebSocket 枚举反查表重建）。

#### 成功响应

```json
{ "success": true, "data": { "message": "Routing updated", "routing_updated": 1, "enum_points_updated": 3 } }
```

前端成功后会重新拉取 `GET /api/instances/{id}/points`，因此 `data` 内容不做强要求。

### 3.2 校验规则

空值（未配置）不参与以下值校验。

| 规则 | 适用 | `field_errors` key 示例 | message 示例 |
|---|---|---|---|
| 点位存在于当前产品 | M/A | `M.1` | `Point M1 is not defined by product PV_Group` |
| 点位是枚举类型 | M/A | `M.5.enumData` | `Point M5 is not an enum point` |
| key 存在于产品 `enumData` | M/A | `M.3.enumData.9` | `Unknown enum key 9` |
| 同一点位 key 不重复 | M/A | `M.3.enumData.2` | `Duplicate enum key 2` |
| M 点不同选项实际值互不重复 | M | `M.3.enumData.2` | `Duplicate device value 22`（重复的每个选项都返回） |
| A 点实际值为数字 | A | `A.1.enumData.1` | `Device value must be numeric` |
| A 点绑定到 C（遥控）时实际值只能是 0 或 1（基于**新路由**） | A | `A.1.enumData.1` | `Control point only accepts 0 or 1` |
| 现有路由校验（通道/点存在、类型匹配、已移除点位不可新建/启用等） | M/A | `A.1.routing` / `M.1.routing` | 沿用现有文案 |

> 说明：前端已按当前所选绑定类型做了同样的拦截（M 去重、A 数字、C 仅 0/1），正常操作不会触发；后端校验用于兜底（直接调接口、并发修改、产品定义变更等）。

### 3.3 422 错误格式（必须）

使用 `common::api_types::AppError` 已有的 `field_errors`：

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "2 enum mapping errors, 1 routing error",
    "field_errors": {
      "M.3.enumData.2": ["Duplicate device value 22"],
      "M.3.enumData.4": ["Duplicate device value 22"],
      "A.1.enumData.1": ["Control point only accepts 0 or 1"],
      "M.1.routing":    ["Point M1 was removed from product PV_Group"]
    }
  }
}
```

**key 格式约定**（前端按此解析，请保持稳定）：

```
{point_type}.{point_id}                      点位级（不存在等）
{point_type}.{point_id}.routing              该点路由错误
{point_type}.{point_id}.enumData             该点枚举整体错误（非枚举点等）
{point_type}.{point_id}.enumData.{key}       某个选项的错误
```

- `point_type` 为 `M` / `A`，`key` 为产品定义的选项 key（字符串）。
- `message` 为汇总文本，前端用作全局提示；`field_errors` 用于行/选项标红。
- 单点 `PUT .../enum-data` 的 422 也建议使用同一 key 格式，便于复用。

### 3.4 `POST /api/instances/{id}/routing/validate`（建议）

- 请求体：与 3.1 完全相同（兼容旧数组形式）。
- 行为：执行 3.1 流程的 1–4 步，不写库。
- 通过：`{ "success": true, "data": { "valid": true } }`
- 不通过：与 3.3 相同的 422 + `field_errors`（或 200 + `valid: false` + `field_errors`，二选一，请告知前端）。

### 3.5 `GET /api/instances/{id}/data` 枚举点返回 key（可选）

现状：`/data` 返回设备原值字符串（如 `"22"`），WebSocket 推枚举 key（如 `2`），首屏若先调 HTTP 需区分两种值。二选一即可：

- **方案 A**：新增查询参数 `?enum=key`，带参数时枚举点返回数字 key（未匹配返回 `null`），普通点不变；不带参数保持原行为。
- **方案 B**：WebSocket 订阅成功后立即推送一帧全量快照（同样使用 key），前端首屏只依赖 WebSocket。

## 4. 前端对接方式（供参考）

后端完成 #1、#2 后，前端改动：

- Submit：一次 `PUT /routing`（对象形式），去掉当前「逐点 PUT enum-data + 失败草稿回填」逻辑。
- 422：解析 `field_errors`，按 key 定位到 M/A 页签、行、选项标红；`message` 全局提示；保持编辑态。
- 成功：刷新 `/points`，退出编辑态。

在后端完成前，前端维持当前实现（先路由、再逐点 enum-data，失败点位保留草稿），可正常使用。

## 5. 测试用例建议

| # | 场景 | 期望 |
|---|---|---|
| 1 | 旧数组请求体 | 行为与现在完全一致 |
| 2 | 只改枚举（`routing: []`） | 200，仅枚举覆盖变化 |
| 3 | 路由 C→A + 值改为 `22` 同一请求 | 200（按新路由校验） |
| 4 | 绑定 C + 值 `22` | 422，`A.{id}.enumData.{key}`，路由也未写入 |
| 5 | M 点两个选项值都为 `22` | 422，两个选项 key 都返回 |
| 6 | 未知 key / 非枚举点 | 422，对应 key |
| 7 | 路由错误 + 枚举错误同时存在 | 422，两类错误都返回，均未写入 |
| 8 | `enumData: []` | 清除该点全部覆盖，恢复模板值 |
| 9 | 省略某选项 | 该选项恢复模板值，其它选项按请求 |
| 10 | 成功后 | `/points` 返回新 `enumData`；WebSocket 枚举 key 按新映射翻译 |
| 11 | `/routing/validate` 同 #4 请求 | 返回相同 `field_errors`，数据库无变化 |
