import { Tooltip } from 'antd';
import React from 'react';
import SemanticTag, { SEMANTIC_COLORS, type SemanticColor } from '../SemanticTag';
import styles from './style.module.scss';
import classNames from 'classnames';

/** 单标签超过该字数时，即使未超出 showLength 也走紧凑+Tooltip，避免表格列溢出 */
const LONG_TAG_CHARS = 8;

/** 对象项：按项指定语义色/提示，用于多语义状态并存（如「已完成」+「待我审批」） */
export interface TagItem {
  /** 列表 key；未传时用文案 */
  key?: React.Key;
  /** 标签文本 */
  label: string;
  /** 单项语义色；未传回落 Tags 的 color */
  color?: SemanticColor | string;
  /** 单项悬停提示（文案被截断时补全） */
  title?: React.ReactNode;
}

export interface TagsProps {
  /** 标签列表：字符串走统一 color；对象项可按项覆盖 color/title */
  tags?: Array<string | TagItem>;
  /** 最多展示的标签数量；未传或无效时展示全部 */
  showLength?: number;
  /** 无标签时的占位，传 null 则不渲染 */
  empty?: React.ReactNode;
  className?: string;
  /** 未指定 color 的标签默认色，默认 INFO */
  color?: SemanticColor | string;
}

type NormalizedTag = {
  key: React.Key;
  label: string;
  color?: SemanticColor | string;
  title?: React.ReactNode;
};

const normalizeTag = (tag: string | TagItem): NormalizedTag => {
  if (typeof tag === 'string') {
    return { key: tag, label: tag };
  }
  return {
    key: tag.key ?? tag.label,
    label: tag.label,
    color: tag.color,
    title: tag.title,
  };
};

const renderTags = (
  tagList: NormalizedTag[],
  options: {
    otherCount?: number;
    nowrap?: boolean;
    className?: string;
    color: SemanticColor | string;
  },
) => {
  const { otherCount = 0, nowrap = false, className, color } = options;
  const layoutClass = nowrap
    ? classNames('tags-tag-list-nowrap', styles['tags-tag-list-nowrap'])
    : undefined;

  return (
    <div className={classNames('tags-tag-list', styles['tags-tag-list'], layoutClass, className)}>
      {tagList.map((tag) => {
        const node = <SemanticTag color={tag.color ?? color}>{tag.label}</SemanticTag>;
        return tag.title == null || tag.title === '' ? (
          <React.Fragment key={tag.key}>{node}</React.Fragment>
        ) : (
          <Tooltip key={tag.key} title={tag.title}>
            <span className={classNames('tags-tag-item-wrap', styles['tags-tag-item-wrap'])}>
              {node}
            </span>
          </Tooltip>
        );
      })}
      {otherCount > 0 && <SemanticTag color={color}>+{otherCount}</SemanticTag>}
    </div>
  );
};

/** 通用标签列表（SemanticTag + showLength 截断；对象项按项着色；长文案 ellipsis + hover 全量） */
const Tags: React.FC<TagsProps> = ({
  tags,
  showLength,
  empty = '-',
  className,
  color = SEMANTIC_COLORS.INFO,
}) => {
  if (!tags?.length) {
    return empty != null ? <>{empty}</> : null;
  }

  const limit = showLength != null && showLength > 0 ? showLength : null;
  const normalized = tags.map(normalizeTag);
  if (limit == null) {
    return renderTags(normalized, { className, color });
  }

  const visibleTags = normalized.slice(0, limit);
  const otherCount = Math.max(0, normalized.length - limit);
  const hasLongTag = normalized.some((t) => t.label.length > LONG_TAG_CHARS);
  const needsCompact = otherCount > 0 || hasLongTag;
  const visible = renderTags(visibleTags, {
    otherCount,
    nowrap: needsCompact,
    className,
    color,
  });

  if (!needsCompact) {
    return visible;
  }

  return (
    <Tooltip
      title={renderTags(normalized, {
        className: classNames('tags-tag-list-tooltip', styles['tags-tag-list-tooltip']),
        color,
      })}
    >
      {visible}
    </Tooltip>
  );
};

export default Tags;
