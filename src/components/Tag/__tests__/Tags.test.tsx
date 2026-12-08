import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SEMANTIC_COLORS } from '../SemanticTag';
import Tags from '../Tags';

describe('Tags', () => {
  it('renders empty placeholder when tags is empty', () => {
    render(<Tags tags={[]} />);
    expect(screen.getByText('-')).toBeInTheDocument();
  });

  it('renders null when tags is empty and empty is null', () => {
    const { container } = render(<Tags tags={[]} empty={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders all tags when showLength is not provided', () => {
    render(<Tags tags={['钉钉', '录屏', '教程']} />);
    expect(screen.getByText('钉钉')).toBeInTheDocument();
    expect(screen.getByText('录屏')).toBeInTheDocument();
    expect(screen.getByText('教程')).toBeInTheDocument();
    expect(screen.queryByText('+1')).not.toBeInTheDocument();
  });

  it('renders all tags when tags count does not exceed showLength', () => {
    const { container } = render(<Tags tags={['钉钉', '录屏']} showLength={2} />);
    const visible = container.querySelector('.tags-tag-list');
    expect(visible?.textContent).toContain('钉钉');
    expect(visible?.textContent).toContain('录屏');
    expect(visible?.textContent).not.toContain('+');
  });

  it('keeps two long tags visible under showLength (compact ellipsis via CSS)', () => {
    const { container } = render(
      <Tags tags={['系统管理员', 'S3 系统管理员 (配置落地)']} showLength={2} />,
    );
    const visible =
      container.querySelector('.tags-tag-list-nowrap') || container.querySelector('.tags-tag-list');
    expect(visible?.textContent).toContain('系统管理员');
    expect(visible?.textContent).toContain('S3 系统管理员 (配置落地)');
    expect(visible?.textContent).not.toContain('+');
  });

  it('truncates tags and shows overflow count when exceeding showLength', () => {
    const { container } = render(
      <Tags tags={['钉钉', '录屏', '教程', '操作演示', '会议']} showLength={2} />,
    );
    const visible =
      container.querySelector('.tags-tag-list-nowrap') || container.querySelector('.tags-tag-list');
    expect(visible?.textContent).toContain('钉钉');
    expect(visible?.textContent).toContain('录屏');
    expect(visible?.textContent).toContain('+3');
    expect(visible?.textContent).not.toContain('教程');
  });

  it('falls back to showing all tags when showLength is invalid', () => {
    const { container } = render(<Tags tags={['钉钉', '录屏', '教程']} showLength={0} />);
    const visible = container.querySelector('.tags-tag-list');
    expect(visible?.textContent).toContain('钉钉');
    expect(visible?.textContent).toContain('录屏');
    expect(visible?.textContent).toContain('教程');
    expect(visible?.textContent).not.toContain('+');
  });

  it('applies custom color', () => {
    render(<Tags tags={['成功']} color={SEMANTIC_COLORS.SUCCESS} />);
    expect(screen.getByText('成功')).toBeInTheDocument();
  });

  it('supports per-item semantic colors for mixed status tags', () => {
    const { container } = render(
      <Tags
        tags={[
          { label: '已完成（可复核）', color: SEMANTIC_COLORS.SUCCESS },
          { label: '待我审批', color: SEMANTIC_COLORS.WARNING },
        ]}
      />,
    );
    const tags = container.querySelectorAll('.ant-tag');
    expect(tags).toHaveLength(2);
    expect(tags[0].getAttribute('style')).toContain('--success-color');
    expect(tags[1].getAttribute('style')).toContain('--warning-color');
  });

  it('falls back to the group color for items without color', () => {
    const { container } = render(
      <Tags
        tags={[{ label: '原状态' }, { label: '提示', color: SEMANTIC_COLORS.WARNING }]}
        color={SEMANTIC_COLORS.SUCCESS}
      />,
    );
    const tags = container.querySelectorAll('.ant-tag');
    expect(tags[0].getAttribute('style')).toContain('--success-color');
    expect(tags[1].getAttribute('style')).toContain('--warning-color');
  });

  it('counts object tags for showLength overflow', () => {
    const { container } = render(
      <Tags
        tags={[{ label: '待批准完成' }, { label: '待我审批' }, { label: '额外状态' }]}
        showLength={2}
      />,
    );
    const visible =
      container.querySelector('.tags-tag-list-nowrap') || container.querySelector('.tags-tag-list');
    expect(visible?.textContent).toContain('待批准完成');
    expect(visible?.textContent).toContain('待我审批');
    expect(visible?.textContent).toContain('+1');
  });

  it('applies compact ellipsis for long object labels', () => {
    const { container } = render(
      <Tags tags={[{ label: 'S3 系统管理员 (配置落地)' }, { label: '普通员工' }]} showLength={2} />,
    );
    expect(container.querySelector('.tags-tag-list-nowrap')).toBeTruthy();
  });

  it('wraps titled item for tooltip', () => {
    const { container } = render(
      <Tags tags={[{ label: '待我审批', title: '当前审批链待你处理' }]} />,
    );
    expect(container.querySelector('.tags-tag-item-wrap')).toBeTruthy();
    expect(screen.getByText('待我审批')).toBeInTheDocument();
  });
});
