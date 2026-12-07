import type { ReactNode } from 'react';
import { AUDIENCE_SLOT_OPTIONS, type AudienceSlotOption } from './audienceSlots';

export type MessageCrudFlags = {
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
};

export type MessageAdminPermissions = {
  template?: Partial<MessageCrudFlags>;
  push?: Partial<MessageCrudFlags>;
  variable?: Partial<MessageCrudFlags>;
};

const ALL_CRUD_OFF: MessageCrudFlags = {
  create: false,
  read: false,
  update: false,
  delete: false,
};

const ALL_CRUD_ON: MessageCrudFlags = {
  create: true,
  read: true,
  update: true,
  delete: true,
};

function mergeCrud(
  partial: Partial<MessageCrudFlags> | undefined,
  fallback: MessageCrudFlags,
): MessageCrudFlags {
  return {
    create: partial?.create ?? fallback.create,
    read: partial?.read ?? fallback.read,
    update: partial?.update ?? fallback.update,
    delete: partial?.delete ?? fallback.delete,
  };
}

/** 解析 Admin 门禁：有 permissions 用细粒度；否则 canWrite 作 Showcase 全开/全关。 */
export function resolveMessageAdminPermissions(
  permissions: MessageAdminPermissions | undefined,
  canWrite: boolean | undefined,
): { template: MessageCrudFlags; push: MessageCrudFlags; variable: MessageCrudFlags } {
  const fallback = canWrite ? ALL_CRUD_ON : ALL_CRUD_OFF;
  if (!permissions) {
    return { template: fallback, push: fallback, variable: fallback };
  }
  return {
    template: mergeCrud(permissions.template, ALL_CRUD_OFF),
    push: mergeCrud(permissions.push, ALL_CRUD_OFF),
    variable: mergeCrud(permissions.variable, ALL_CRUD_OFF),
  };
}

export type MessageTemplateAdminItem = {
  id?: string;
  code?: string;
  eventKey?: string;
  scenario?: string;
  label?: string;
  messageType?: string;
  titleTemplate?: string;
  titlePreview?: string;
  bodyTemplate?: string;
  audienceRoles?: string[];
  roles?: string[];
  /** 受众槽位码（与 mc audienceSlots 对齐） */
  audienceSlots?: string[];
  enabled?: boolean;
  channel?: string;
  /**
   * 配置归属：catalog=Agent 内置（可虚拟行）；tenant=租户自定义/覆盖。
   * 与 mc list `source` 对齐。
   */
  source?: 'catalog' | 'tenant';
};

export type MessageEventCatalogItem = {
  eventKey: string;
  label: string;
  messageType?: string;
};

/** catalog API 完整载荷（含变量 SSOT 与配置页元数据） */
export type MessageEventCatalogPayload = {
  events: MessageEventCatalogItem[];
  /** 原始 schema；优先用 variables */
  contextSchema?: Record<string, string | { type?: string; label?: string }>;
  variables?: MessageTemplateVariable[];
  /** 受众槽位 options（与 core AUDIENCE_SLOT_OPTIONS 对齐；有则优先） */
  audienceSlotOptions?: { value: string; label: string }[];
  /** 等级词表；缺省/空 = 该系统无等级（配置页隐藏等级列与编辑器） */
  levels?: MessageLevelOption[];
  /** 新建推送规则的 levels 初值；未声明则 [] */
  defaultLevels?: string[];
  /** 等级字段业务说明（catalog 文案） */
  levelsTip?: string;
  /** 自动编号前缀；缺省由原 codePrefix prop / MEQ 兜底 */
  codePrefix?: { template?: string; rule?: string };
};

export type MessageAudienceRoleOption = {
  /** 写入模板的角色码 */
  code: string;
  /** 展示名（来自 SSO / fixture） */
  name: string;
};

/** 推送规则例外抄送选项（SSO 本租户用户；展示名取自接口） */
export type MessageAudienceUserOption = {
  id: string;
  /** displayName 优先 */
  name: string;
  /** 工号（SSO employeeId） */
  employeeId?: string;
  /** 主部门 / 首个组织名（SSO orgs） */
  departmentName?: string;
  /** 角色展示名，顿号拼接（SSO roles.name） */
  roleNames?: string;
};

/** 例外抄送分页查询（core 固定 pageSize=20；1-based page） */
export type MessageAudienceUsersPageQuery = {
  page: number;
  pageSize: number;
  keyword?: string;
};

/** 例外抄送分页结果 */
export type MessageAudienceUsersPageResult = {
  items: MessageAudienceUserOption[];
  total: number;
  /** 本页原始条数（过滤 isActive 前）；用于 hasMore，缺省回落 items.length */
  rawCount?: number;
};

export type MessageTemplateVariable = {
  key: string;
  /** 可选中文说明；无则下拉只显示 code */
  label?: string;
  type?: string;
  source?: 'catalog' | 'tenant';
  baseline?: boolean;
};

/** 变量管理行 */
export type MessageTemplateVariableAdmin = MessageTemplateVariable;

export type PushRuleAdminItem = {
  id?: string;
  code?: string;
  label?: string;
  eventKey?: string;
  levels?: string[];
  templateCode?: string;
  audienceRoles?: string[];
  audienceUserIds?: string[];
  audienceSlots?: string[];
  channels?: string[];
  slaHours?: number;
  scanLookbackDays?: number;
  enabled?: boolean;
};

/** 推送规则「级别」多选 option；档位语义因业务而异，须由业务 DI，core 不内置 L1/L2/… */
export type MessageLevelOption = {
  value: string;
  label: string;
};

export type MessageTemplateAdminProps = {
  fetchTemplates: () => Promise<MessageTemplateAdminItem[]>;
  saveTemplate?: (item: MessageTemplateAdminItem) => Promise<void>;
  /**
   * 事件目录。可返回数组（仅 events）或完整 payload（含 variables / contextSchema）。
   * 变量优先取 payload.variables，否则从 contextSchema 推导；**禁止** FE 平行 DEFAULT_VARS。
   */
  fetchEventCatalog?: () => Promise<MessageEventCatalogItem[] | MessageEventCatalogPayload>;
  /** 列表行切换启用（不经新建表单） */
  setTemplateEnabled?: (item: MessageTemplateAdminItem, enabled: boolean) => Promise<void>;
  /**
   * 受众角色选项（SSO 本系统角色）。未传且无 renderAudienceField 时用空 Select（禁 tags 手输码）。
   */
  fetchAudienceRoles?: () => Promise<MessageAudienceRoleOption[]>;
  /**
   * @deprecated 进页全量拉人已废弃；请用 fetchAudienceUsersPage（弹窗分页触底）。
   * reload 不再调用本回调。
   */
  fetchAudienceUsers?: () => Promise<MessageAudienceUserOption[]>;
  /**
   * 推送规则「例外抄送」分页（弹窗打开拉第 1 页，触底翻页；pageSize 由 core 固定 20）。
   * 未传则例外抄送 Select 为空（禁手输 id）；展示名须来自接口 displayName。
   */
  fetchAudienceUsersPage?: (
    q: MessageAudienceUsersPageQuery,
  ) => Promise<MessageAudienceUsersPageResult>;
  /**
   * 编辑已选 audienceUserIds 时补标签回显（少量按 id 拉详情；勿对整页扇出）。
   */
  fetchAudienceUsersByIds?: (ids: string[]) => Promise<MessageAudienceUserOption[]>;
  /**
   * 推送规则「级别」多选 options（业务注入）。
   * @deprecated 等级须来自 catalog.levels；本 prop 仅在 catalog 未声明时作过渡兜底。
   */
  levelOptions?: readonly MessageLevelOption[];
  /**
   * 新建推送规则时 levels 初值；未传则 `[]`
   * @deprecated 须来自 catalog.defaultLevels。
   */
  defaultLevels?: readonly string[];
  /**
   * 级别字段 labelTips；未传用中性说明（不写死「L1 最高」等业务语义）
   * @deprecated 须来自 catalog.levelsTip。
   */
  levelFieldTips?: string;
  /**
   * @deprecated 变量须来自 catalog；仅联调 fixture 可传。业务页勿硬编码平行表。
   */
  templateVariables?: MessageTemplateVariable[];
  /** 预览用示例值；未传则按 variables 生成 */
  previewVars?: Record<string, string>;
  /**
   * Showcase 快捷：true→十二项全开，false→全关。
   * 业务仓须传 permissions，禁止只靠 canWrite 当真门禁。
   */
  canWrite?: boolean;
  /**
   * 细粒度 CRUD 门禁（模板 / 推送 / 变量 × create|read|update|delete）。
   * 传入后优先于 canWrite。
   */
  permissions?: MessageAdminPermissions;
  /** 模板受众角色插槽；须保持多选下拉语义，禁止 Tree 盖壳默认 Select */
  renderAudienceField?: (ctx: {
    roles: string[];
    onChange: (roles: string[]) => void;
  }) => ReactNode;
  /** @deprecated 优先传 fetchPushRules */
  pushRulesSlot?: ReactNode;
  fetchPushRules?: () => Promise<PushRuleAdminItem[]>;
  savePushRule?: (item: PushRuleAdminItem) => Promise<void>;
  setPushRuleEnabled?: (item: PushRuleAdminItem, enabled: boolean) => Promise<void>;
  deletePushRule?: (item: PushRuleAdminItem) => Promise<void>;
  fetchVariables?: () => Promise<MessageTemplateVariableAdmin[]>;
  saveVariable?: (item: MessageTemplateVariableAdmin) => Promise<void>;
  deleteVariable?: (item: MessageTemplateVariableAdmin) => Promise<void>;
  emptyText?: string;
  className?: string;
  /**
   * 自动编号前缀，默认 MEQ
   * @deprecated 须来自 catalog.codePrefix.template。
   */
  codePrefix?: string;
};

/** 配置页元数据解析结果：catalog 为 SSOT，旧 props 仅作过渡兜底。 */
export type ResolvedAdminOptions = {
  levels: MessageLevelOption[];
  defaultLevels: string[];
  levelFieldTips?: string;
  codePrefix: string;
  audienceSlotOptions: AudienceSlotOption[];
};

export function resolveAdminOptions(opts: {
  catalog?: MessageEventCatalogPayload | null;
  levelOptions?: readonly MessageLevelOption[];
  defaultLevels?: readonly string[];
  levelFieldTips?: string;
  codePrefix?: string;
}): ResolvedAdminOptions {
  const cat = opts.catalog;
  const levels =
    cat?.levels && cat.levels.length
      ? [...cat.levels]
      : opts.levelOptions
        ? [...opts.levelOptions]
        : [];
  const defaultLevels =
    cat?.defaultLevels && cat.defaultLevels.length
      ? [...cat.defaultLevels]
      : opts.defaultLevels
        ? [...opts.defaultLevels]
        : [];
  const slots =
    cat?.audienceSlotOptions && cat.audienceSlotOptions.length
      ? cat.audienceSlotOptions
      : AUDIENCE_SLOT_OPTIONS;
  return {
    levels,
    defaultLevels,
    levelFieldTips: cat?.levelsTip || opts.levelFieldTips,
    codePrefix: cat?.codePrefix?.template || opts.codePrefix || 'MEQ',
    audienceSlotOptions: [...slots],
  };
}

export function variablesFromCatalog(
  payload: MessageEventCatalogPayload | null | undefined,
): MessageTemplateVariable[] {
  if (!payload) return [];
  if (Array.isArray(payload.variables) && payload.variables.length) {
    return payload.variables
      .map((v) => ({
        key: String(v.key || '').trim(),
        label: v.label,
        type: v.type,
        source: v.source,
        baseline: v.baseline,
      }))
      .filter((v) => v.key);
  }
  const schema = payload.contextSchema;
  if (!schema || typeof schema !== 'object') return [];
  return Object.entries(schema)
    .map(([key, raw]) => {
      if (typeof raw === 'string') return { key, type: raw };
      if (raw && typeof raw === 'object') {
        return {
          key,
          type: raw.type || 'string',
          label: raw.label,
        };
      }
      return { key };
    })
    .filter((v) => v.key);
}

export function previewVarsFromVariables(vars: MessageTemplateVariable[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const v of vars) {
    out[v.key] = v.type === 'number' ? '1' : v.label || v.key;
  }
  return out;
}
