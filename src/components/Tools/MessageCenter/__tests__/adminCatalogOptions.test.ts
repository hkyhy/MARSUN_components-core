import { describe, expect, it } from 'vitest';
import { resolveAdminOptions } from '../MessageTemplateAdmin/types';
import { AUDIENCE_SLOT_OPTIONS } from '../MessageTemplateAdmin/audienceSlots';

describe('resolveAdminOptions', () => {
  it('catalog 为 SSOT：覆盖旧 props', () => {
    const r = resolveAdminOptions({
      catalog: {
        events: [],
        levels: [
          { value: 'L1', label: 'L1' },
          { value: 'L2', label: 'L2' },
        ],
        defaultLevels: ['L2'],
        levelsTip: 'catalog tip',
        codePrefix: { template: 'MSQ', rule: 'PSQ' },
        audienceSlotOptions: [{ value: 'task.assignee', label: '接受任务的人' }],
      },
      levelOptions: [{ value: 'LEGACY', label: 'LEGACY' }],
      defaultLevels: ['LEGACY'],
      levelFieldTips: 'legacy tip',
      codePrefix: 'MS',
    });
    expect(r.levels.map((x) => x.value)).toEqual(['L1', 'L2']);
    expect(r.defaultLevels).toEqual(['L2']);
    expect(r.levelFieldTips).toBe('catalog tip');
    expect(r.codePrefix).toBe('MSQ');
    expect(r.audienceSlotOptions).toEqual([{ value: 'task.assignee', label: '接受任务的人' }]);
  });

  it('S4 catalog 未声明等级：无旧 props 时等级为空（配置页隐藏）', () => {
    const r = resolveAdminOptions({
      catalog: {
        events: [],
        codePrefix: { template: 'MEQ', rule: 'PEQ' },
      },
    });
    expect(r.levels).toEqual([]);
    expect(r.defaultLevels).toEqual([]);
    expect(r.codePrefix).toBe('MEQ');
    expect(r.audienceSlotOptions).toEqual(AUDIENCE_SLOT_OPTIONS);
  });

  it('旧 pin 过渡：catalog 未声明时回落旧 props', () => {
    const r = resolveAdminOptions({
      catalog: { events: [] },
      levelOptions: [{ value: 'L2+', label: 'L2+' }],
      defaultLevels: ['L2+'],
      levelFieldTips: 'legacy tip',
      codePrefix: 'MS',
    });
    expect(r.levels.map((x) => x.value)).toEqual(['L2+']);
    expect(r.defaultLevels).toEqual(['L2+']);
    expect(r.levelFieldTips).toBe('legacy tip');
    expect(r.codePrefix).toBe('MS');
  });
});
