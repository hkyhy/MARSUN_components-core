import {
  FormInfo,
  FormModal,
  Input,
  InputNumber,
  Select,
  SuperSelect,
  createPagedSuperSelectApi,
  pagedSuperSelectGetSearchProps,
  pagedSuperSelectPagination,
  type SuperSelectOption,
} from '@/components/FormInfo';
import { Alert } from '@/components/Alert';
import { Empty } from '@/components/Empty';
import { PageSpin } from '@/components/Layout';
import { Table } from '@/components/Table';
import { Button, Modal, Space, Switch, message } from 'antd';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  MessageAudienceRoleOption,
  MessageAudienceUserOption,
  MessageAudienceUsersPageQuery,
  MessageAudienceUsersPageResult,
  MessageCrudFlags,
  MessageEventCatalogItem,
  MessageLevelOption,
  MessageTemplateAdminItem,
  PushRuleAdminItem,
} from '../types';
import {
  AUDIENCE_SLOT_OPTIONS,
  ORG_TENANT_SLOT,
  hasAudienceSelection,
  normalizeAudienceSlots,
  type AudienceSlotOption,
} from '../audienceSlots';
import { resolveTemplateCodeAfterEventChange } from '../../utils/adminGuards';
import { buildAudienceUserSelectOptions } from '../../utils/audienceUserSelectOptions';
import styles from '../style.module.scss';

/** CI tsc：kne Select 重载与 FieldProps 交叉时误匹配 FormItem children；宽化为任意 props */
const FiSelect = Select as unknown as React.ComponentType<Record<string, unknown>>;
const FiInput = Input as unknown as React.ComponentType<Record<string, unknown>>;
const FiInputNumber = InputNumber as unknown as React.ComponentType<Record<string, unknown>>;

/** ReactModal zIndex≈1100；Select 默认 1050 会钻到 footer 后面。挂 body + 抬高弹出层 */
const selectInModalPopupProps = {
  getPopupContainer: () => document.body,
  styles: { popup: { root: { zIndex: 2000 } } },
} as const;

/** 例外抄送 SuperSelect 滚动分页（对齐建单品种） */
const AUDIENCE_USERS_PAGE_SIZE = 20;

export type PushRulesPanelProps = {
  crud: MessageCrudFlags;
  catalog: MessageEventCatalogItem[];
  templates: MessageTemplateAdminItem[];
  roleOptions: MessageAudienceRoleOption[];
  /** 角色 options 加载失败短文案（勿静默空列表） */
  audienceRolesError?: string;
  /** 例外抄送分页；未传则 SuperSelect 禁用 */
  fetchAudienceUsersPage?: (
    q: MessageAudienceUsersPageQuery,
  ) => Promise<MessageAudienceUsersPageResult>;
  /** 已选 userIds 标签回显（少量按 id） */
  fetchAudienceUsersByIds?: (ids: string[]) => Promise<MessageAudienceUserOption[]>;
  /**
   * 级别多选 options（业务注入）。未传 / 空 → 该系统无等级：隐藏等级列/编辑器。
   * 业务侧应由 catalog.levels 驱动；禁 core 写死业务档位。
   */
  levelOptions?: readonly MessageLevelOption[];
  /** 新建规则 levels 初值；未传则 `[]` */
  defaultLevels?: readonly string[];
  /** 级别字段 tip；未传用中性说明 */
  levelFieldTips?: string;
  /** 受众槽位 options（catalog 驱动；未传回落 core 常量） */
  audienceSlotOptions?: readonly AudienceSlotOption[];
  fetchPushRules: () => Promise<PushRuleAdminItem[]>;
  savePushRule: (item: PushRuleAdminItem) => Promise<void>;
  setPushRuleEnabled?: (item: PushRuleAdminItem, enabled: boolean) => Promise<void>;
  deletePushRule?: (item: PushRuleAdminItem) => Promise<void>;
  createNonce?: number;
};

const DEFAULT_LEVEL_FIELD_TIPS =
  '规则匹配 emit 时带 level 会对齐所选档；选项由业务注入（各系统档位不同）。';

type FormShape = {
  label?: string;
  eventKey?: string;
  templateCode?: string;
  levels?: string[];
  audienceRoles?: string[];
  audienceUserIds?: string[];
  audienceSlots?: string[];
  slaHours?: number;
  scanLookbackDays?: number;
};

/**
 * 推送规则 CRUD：必含 eventKey + templateCode；channels 默认 in_app。
 * 受众：角色多选 + 通知范围（audienceSlots）+ 例外抄送；roles∪slots∪userIds 至少一个。
 * 例外抄送：FormInfo SuperSelect + createPagedSuperSelectApi 滚动分页。
 */
export const PushRulesPanel: React.FC<PushRulesPanelProps> = ({
  crud,
  catalog,
  templates,
  roleOptions,
  audienceRolesError = '',
  fetchAudienceUsersPage,
  fetchAudienceUsersByIds,
  levelOptions = [],
  defaultLevels = [],
  levelFieldTips = DEFAULT_LEVEL_FIELD_TIPS,
  audienceSlotOptions = AUDIENCE_SLOT_OPTIONS,
  fetchPushRules,
  savePushRule,
  setPushRuleEnabled,
  deletePushRule,
  createNonce = 0,
}) => {
  const canCreate = crud.create;
  const canUpdate = crud.update;
  const canDelete = crud.delete;
  const canRead = crud.read;
  /** catalog 无等级 = 该系统不展示等级列/编辑器，保存固定 [] */
  const levelSupported = levelOptions.length > 0;
  const formWritable = (creating: boolean) => (creating ? canCreate : canUpdate);

  const [rows, setRows] = useState<PushRuleAdminItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<PushRuleAdminItem | null>(null);
  const [isCreate, setIsCreate] = useState(false);
  /** 已选 userIds 标签回显（有 api 时仍可用 options 喂 labelMap） */
  const [selectedAudienceOptions, setSelectedAudienceOptions] = useState<SuperSelectOption[]>([]);
  const [audienceSelectNonce, setAudienceSelectNonce] = useState(0);

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchPushRules();
      setRows(Array.isArray(list) ? list : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [fetchPushRules]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (!createNonce || !canCreate) return;
    const first = catalog[0];
    const tplForEvent = templates.find((t) => t.eventKey === first?.eventKey);
    setIsCreate(true);
    setEditing({
      label: first?.label || '新建推送规则',
      eventKey: first?.eventKey || '',
      templateCode: tplForEvent?.code || '',
      levels: levelSupported && Array.isArray(defaultLevels) ? [...defaultLevels] : [],
      audienceRoles: [],
      audienceUserIds: [],
      audienceSlots: [],
      channels: ['in_app'],
      slaHours: 36,
      scanLookbackDays: 7,
      enabled: true,
    });
    // defaultLevels 仅在打开新建时取样；勿列入 deps（业务常传内联数组）
    // eslint-disable-next-line react-hooks/exhaustive-deps -- createNonce 驱动打开
  }, [createNonce, canCreate, catalog, templates]);

  /** 打开弹窗：仅补已选标签；列表由 SuperSelect api 滚动加载 */
  useEffect(() => {
    if (!editing) {
      setSelectedAudienceOptions([]);
      return;
    }
    let cancelled = false;
    const selectedIds = (editing.audienceUserIds || []).filter(Boolean);
    void (async () => {
      let selected: MessageAudienceUserOption[] = [];
      if (selectedIds.length && fetchAudienceUsersByIds) {
        try {
          selected = (await fetchAudienceUsersByIds(selectedIds)).filter((u) => u?.id);
        } catch {
          selected = selectedIds.map((id) => ({ id, name: id }));
        }
      } else if (selectedIds.length) {
        selected = selectedIds.map((id) => ({ id, name: id }));
      }
      if (cancelled) return;
      setSelectedAudienceOptions(buildAudienceUserSelectOptions(selected));
      setAudienceSelectNonce((n) => n + 1);
    })();
    return () => {
      cancelled = true;
    };
  }, [editing, fetchAudienceUsersByIds]);

  const audienceUsersApi = useMemo(() => {
    if (!fetchAudienceUsersPage) return undefined;
    return createPagedSuperSelectApi({
      pageSize: AUDIENCE_USERS_PAGE_SIZE,
      loadPage: async (query) => {
        const res = await fetchAudienceUsersPage({
          page: query.currentPage,
          pageSize: query.pageSize,
          keyword: query.keyword,
        });
        const pageData = buildAudienceUserSelectOptions(res?.items || []).map((o) => ({
          value: o.value,
          label: o.label,
          description: o.description,
        }));
        return {
          pageData,
          totalCount: typeof res?.total === 'number' ? res.total : pageData.length,
        };
      },
      onError: (err) => {
        message.error(err instanceof Error ? err.message : '例外抄送人员加载失败');
      },
    });
  }, [fetchAudienceUsersPage]);

  const audienceUsersGetSearchProps = useMemo(
    () => pagedSuperSelectGetSearchProps(AUDIENCE_USERS_PAGE_SIZE),
    [],
  );

  const audienceUsersPagination = useMemo(
    () => pagedSuperSelectPagination(AUDIENCE_USERS_PAGE_SIZE),
    [],
  );

  const templatesForEvent = useCallback(
    (eventKey?: string) =>
      templates
        .filter((t) => !eventKey || t.eventKey === eventKey)
        .map((t) => ({
          value: String(t.code || ''),
          label: `${t.label || t.code || ''}（${t.code || ''}）`,
        }))
        .filter((o) => o.value),
    [templates],
  );

  const tplOptions = useMemo(
    () => templatesForEvent(editing?.eventKey),
    [templatesForEvent, editing?.eventKey],
  );
  const scenarioLabel = useMemo(() => {
    const ek = editing?.eventKey;
    return catalog.find((c) => c.eventKey === ek)?.label || ek || '当前场景';
  }, [catalog, editing?.eventKey]);
  const noTplForEvent = Boolean(editing) && tplOptions.length === 0;

  const formData = useMemo(
    () => ({
      label: editing?.label,
      eventKey: editing?.eventKey,
      templateCode: editing?.templateCode,
      levels: editing?.levels || [],
      audienceRoles: editing?.audienceRoles || [],
      audienceUserIds: editing?.audienceUserIds || [],
      audienceSlots: editing?.audienceSlots || [],
      slaHours: editing?.slaHours ?? 0,
      scanLookbackDays: editing?.scanLookbackDays ?? 0,
    }),
    [editing],
  );

  const formProps = useMemo(
    () => ({
      data: formData,
      onSubmit: async (data: FormShape) => {
        if (!formWritable(isCreate) || !editing) {
          message.warning('当前为只读');
          return false;
        }
        const eventKey = String(editing.eventKey || data.eventKey || '').trim();
        const templateCode = String(data.templateCode || '').trim();
        if (!eventKey) {
          message.warning('请选择事件');
          return false;
        }
        if (!templateCode) {
          message.warning('请关联模板编号');
          return false;
        }
        if (templatesForEvent(eventKey).length === 0) {
          message.warning('该场景暂无消息模板，请先到「消息模板」新建后再关联');
          return false;
        }
        const audienceRoles = data.audienceRoles || [];
        const audienceUserIds = data.audienceUserIds || [];
        const audienceSlots = normalizeAudienceSlots(data.audienceSlots || [], audienceSlotOptions);
        if (
          !hasAudienceSelection({
            roles: audienceRoles,
            slots: audienceSlots,
            userIds: audienceUserIds,
          })
        ) {
          message.warning('请选择受众角色、通知范围或例外抄送（至少一个）');
          return false;
        }
        if (audienceSlots.includes(ORG_TENANT_SLOT)) {
          const ok = await new Promise<boolean>((resolve) => {
            Modal.confirm({
              title: '确认通知本租户全员？',
              content:
                '已选「本租户（全公司）」：将向当前租户内用户展开（≠跨租户）。emit 时按页拉取，可能人数较多。确认保存？',
              okText: '确认保存',
              cancelText: '取消',
              onOk: () => resolve(true),
              onCancel: () => resolve(false),
            });
          });
          if (!ok) return false;
        }
        try {
          await savePushRule({
            ...editing,
            label: String(data.label || editing.label || '').trim() || eventKey,
            eventKey,
            templateCode,
            levels: levelSupported ? data.levels || [] : [],
            audienceRoles,
            audienceUserIds,
            audienceSlots,
            channels: ['in_app'],
            slaHours: Number(data.slaHours ?? 0),
            scanLookbackDays: Number(data.scanLookbackDays ?? 0),
            enabled: isCreate ? true : editing.enabled !== false,
          });
          message.success('已保存');
          setEditing(null);
          await reload();
        } catch (e) {
          message.error(e instanceof Error ? e.message : String(e));
          return false;
        }
      },
    }),
    [
      canCreate,
      canUpdate,
      editing,
      formData,
      isCreate,
      reload,
      savePushRule,
      templatesForEvent,
      levelSupported,
      audienceSlotOptions,
    ],
  );

  const columns = useMemo(
    () => [
      { title: '名称', dataIndex: 'label', key: 'label', ellipsis: true },
      {
        title: '事件',
        dataIndex: 'eventKey',
        key: 'eventKey',
        render: (v: string) => catalog.find((c) => c.eventKey === v)?.label || v || '—',
      },
      { title: '关联模板', dataIndex: 'templateCode', key: 'templateCode', width: 140 },
      ...(levelSupported
        ? [
            {
              title: '级别',
              dataIndex: 'levels',
              key: 'levels',
              width: 100,
              render: (lv: string[] | undefined) => (lv || []).join(',') || '—',
            },
          ]
        : []),
      {
        title: '启用',
        dataIndex: 'enabled',
        key: 'enabled',
        width: 80,
        render: (_: unknown, r: PushRuleAdminItem) => (
          <Switch
            size="small"
            checked={r.enabled !== false}
            disabled={!canUpdate || !setPushRuleEnabled}
            onChange={(checked) => {
              void (async () => {
                try {
                  await setPushRuleEnabled?.(r, checked);
                  await reload();
                } catch (e) {
                  message.error(e instanceof Error ? e.message : String(e));
                }
              })();
            }}
          />
        ),
      },
      {
        title: '操作',
        key: 'actions',
        width: 140,
        render: (_: unknown, r: PushRuleAdminItem) => (
          <Space size="small">
            <Button
              type="link"
              size="small"
              disabled={!canUpdate}
              onClick={() => {
                setIsCreate(false);
                setEditing({
                  ...r,
                  audienceRoles: r.audienceRoles || [],
                  audienceUserIds: r.audienceUserIds || [],
                  audienceSlots: r.audienceSlots || [],
                });
              }}
            >
              编辑
            </Button>
            {canDelete && deletePushRule ? (
              <Button
                type="link"
                size="small"
                danger
                onClick={() => {
                  void (async () => {
                    try {
                      await deletePushRule(r);
                      message.success('已删除');
                      await reload();
                    } catch (e) {
                      message.error(e instanceof Error ? e.message : String(e));
                    }
                  })();
                }}
              >
                删除
              </Button>
            ) : null}
          </Space>
        ),
      },
    ],
    [canUpdate, canDelete, catalog, deletePushRule, reload, setPushRuleEnabled, levelSupported],
  );

  const audienceUserField = audienceUsersApi ? (
    <SuperSelect
      key={`audienceUserIds-${editing?.id || editing?.code || 'new'}-${audienceSelectNonce}`}
      name="audienceUserIds"
      label="例外抄送"
      disabled={!formWritable(isCreate)}
      api={audienceUsersApi}
      options={selectedAudienceOptions}
      getSearchProps={audienceUsersGetSearchProps}
      pagination={audienceUsersPagination}
      placeholder="选择例外抄送人（可多选，日常可留空）"
      searchPlaceholder="搜索姓名/工号"
      allowClear
      overlayStyle={{ zIndex: 2000 }}
      labelTips="非常驻名单：仅管理员例外通知等场景。SuperSelect 滚动分页；人多时优先搜姓名/工号。与角色、通知范围并集送达；任务当事人优先用槽位 + emit.audienceContext。"
    />
  ) : (
    <SuperSelect
      key="audienceUserIds-disabled"
      name="audienceUserIds"
      label="例外抄送"
      disabled
      options={[]}
      placeholder="未配置人员分页接口"
      labelTips="业务须注入 fetchAudienceUsersPage。"
    />
  );

  return (
    <div className={styles.pane}>
      {error ? <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} /> : null}
      <PageSpin spinning={loading}>
        {!canRead ? (
          <Empty description="无消息推送读取权限" />
        ) : rows.length === 0 && !loading ? (
          <Empty description="暂无推送规则" />
        ) : (
          <Table<PushRuleAdminItem>
            rowKey={(r) => r.id || r.code || String(r.eventKey)}
            tableName="msg-center-push-rules"
            columnConfigEnabled={false}
            columnResizeEnabled={false}
            columns={columns}
            dataSource={rows}
            pagination={false}
            size="small"
          />
        )}
      </PageSpin>
      <FormModal
        title={isCreate ? '新建推送规则' : '编辑推送规则'}
        open={Boolean(editing)}
        onCancel={() => setEditing(null)}
        width={560}
        size="small"
        className="msg-center-form-modal"
        okText="保存"
        okButtonProps={{ disabled: noTplForEvent || !formWritable(isCreate) }}
        autoClose={false}
        formProps={formProps}
      >
        {noTplForEvent ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={`「${scenarioLabel}」暂无消息模板`}
            description="请先到「消息模板」Tab 为该场景新建模板，再回来关联。当前无法保存推送规则。"
          />
        ) : null}
        {audienceRolesError ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={`受众角色加载失败：${audienceRolesError}`}
          />
        ) : null}
        <FormInfo
          column={1}
          list={[
            <FiSelect
              key="eventKey"
              name="eventKey"
              label="适用场景"
              rule="REQ"
              disabled={!formWritable(isCreate)}
              options={catalog.map((c) => ({
                value: c.eventKey,
                label: c.label || c.eventKey,
              }))}
              optionFilterProp="label"
              placeholder={catalog.length ? '点击下拉选择场景' : '暂无事件目录'}
              notFoundContent="暂无场景"
              onChange={(ek: string) => {
                const next = String(ek || '');
                const opts = templatesForEvent(next);
                setEditing((prev) =>
                  prev
                    ? {
                        ...prev,
                        eventKey: next,
                        templateCode: resolveTemplateCodeAfterEventChange(prev.templateCode, opts),
                        label: catalog.find((c) => c.eventKey === next)?.label || prev.label,
                      }
                    : prev,
                );
              }}
              {...selectInModalPopupProps}
            />,
            <FiInput
              key="label"
              name="label"
              label="名称"
              rule="REQ"
              disabled={!formWritable(isCreate)}
            />,
            <FiSelect
              key={`tpl-${editing?.eventKey || ''}`}
              name="templateCode"
              label="关联模板"
              rule="REQ"
              disabled={(!canUpdate && !isCreate) || noTplForEvent}
              options={tplOptions}
              optionFilterProp="label"
              placeholder={
                noTplForEvent ? '该场景暂无模板，请先新建消息模板' : '点击下拉选择本场景已有模板'
              }
              notFoundContent="该场景暂无模板"
              labelTips="选项来自「消息模板」Tab 中与当前适用场景相同的模板（按模板编号关联）。"
              {...selectInModalPopupProps}
            />,
            ...(levelSupported
              ? [
                  <FiSelect
                    key="levels"
                    name="levels"
                    label="级别"
                    mode="multiple"
                    disabled={!canUpdate && !isCreate}
                    options={levelOptions}
                    placeholder="点击下拉选择级别（可多选）"
                    notFoundContent="无级别选项"
                    labelTips={levelFieldTips}
                    {...selectInModalPopupProps}
                  />,
                ]
              : []),
            <FiSelect
              key="audienceRoles"
              name="audienceRoles"
              label="受众角色"
              mode="multiple"
              disabled={!formWritable(isCreate)}
              options={roleOptions.map((r) => ({ value: r.code, label: r.name || r.code }))}
              optionFilterProp="label"
              placeholder={
                audienceRolesError
                  ? '角色加载失败'
                  : roleOptions.length
                    ? '点击下拉选择角色（可多选）'
                    : '暂无角色（请确认本系统已配置角色）'
              }
              notFoundContent={
                audienceRolesError ? `加载失败：${audienceRolesError}` : '暂无角色数据'
              }
              labelTips="主路径：本系统 SSO 角色（这类事常驻通知谁）。可与「通知范围」「例外抄送」并存；emit 时与显式 userIds **并集**（不再互相覆盖）。至少填角色/槽位/例外抄送之一。"
              {...selectInModalPopupProps}
            />,
            <FiSelect
              key="audienceSlots"
              name="audienceSlots"
              label="通知范围"
              mode="multiple"
              disabled={!formWritable(isCreate)}
              options={audienceSlotOptions.map((o) => ({
                value: o.value,
                label: o.label,
              }))}
              optionFilterProp="label"
              maxTagCount="responsive"
              placeholder="可选：本人/领导/部门/分厂/租户或任务当事人"
              notFoundContent="暂无槽位"
              labelTips="相对关系与组织范围依赖业务 emit 的 audienceContext；无上下文的槽不会发出。选「本租户（全公司）」保存前会二次确认。与角色、例外抄送并集送达。"
              {...selectInModalPopupProps}
            />,
            audienceUserField,
            <FiInputNumber
              key="slaHours"
              name="slaHours"
              label="处理时限(小时)"
              disabled={!canUpdate && !isCreate}
              min={0}
              precision={0}
              step={1}
              style={{ width: '100%' }}
              labelTips="期望处理完成的时限（小时），默认 36。本期仅存配置，站内信推送暂不自动计时催办。"
            />,
            <FiInputNumber
              key="scanLookbackDays"
              name="scanLookbackDays"
              label="扫描回看(天)"
              disabled={!canUpdate && !isCreate}
              min={0}
              precision={0}
              step={1}
              style={{ width: '100%' }}
              labelTips="巡检/匹配规则时往回看多少天的业务数据，默认 7。本期仅存配置，由后续巡检任务消费。"
            />,
          ]}
        />
      </FormModal>
    </div>
  );
};

export default PushRulesPanel;
