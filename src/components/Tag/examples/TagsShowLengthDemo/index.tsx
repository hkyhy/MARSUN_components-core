import { Tags, SEMANTIC_COLORS, type TagItem } from '@/components';
import { Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import React from 'react';

type Row = { scene: string; tags: Array<string | TagItem> };

const DATA: Row[] = [
  {
    scene: '多语义状态（按项着色）',
    tags: [
      { label: '已完成（可复核）', color: SEMANTIC_COLORS.SUCCESS },
      { label: '待我审批', color: SEMANTIC_COLORS.WARNING, title: '当前审批链待你处理' },
    ],
  },
  {
    scene: '未超限（短文案）',
    tags: ['系统管理员', '普通员工'],
  },
  {
    scene: '未超限但长文案（ellipsis + hover）',
    tags: ['系统管理员', 'S3 系统管理员 (配置落地)'],
  },
  {
    scene: '超出 showLength=+N',
    tags: ['系统管理员', '普通员工', '共享组审阅', '数据资产管理员'],
  },
];

const columns: ColumnsType<Row> = [
  { title: '场景', dataIndex: 'scene', width: 220 },
  {
    title: '状态 / 角色（showLength=2）',
    key: 'tags',
    width: 240,
    render: (_, r) => <Tags tags={r.tags} showLength={2} color={SEMANTIC_COLORS.INFO} />,
  },
];

/** Tags：按项语义色、showLength 截断、长文案 ellipsis、hover 全量 */
const TagsShowLengthDemo: React.FC = () => (
  <Table<Row>
    rowKey="scene"
    size="small"
    pagination={false}
    bordered
    dataSource={DATA}
    columns={columns}
  />
);

export default TagsShowLengthDemo;
