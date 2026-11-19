<script setup lang="ts">
import type { StoryDiagnostic, StoryTreeNode } from '../../shared/protocol'

const props = defineProps<{
  nodes: StoryTreeNode[]
  depth: number
  selectedId: string
  collapsed: string[]
  diagnostics: Record<string, StoryDiagnostic[]>
}>()

const emit = defineEmits<{
  select: [id: string]
  toggle: [id: string]
}>()

const isCollapsed = (id: string): boolean => props.collapsed.includes(id)
const issues = (id: string): StoryDiagnostic[] => props.diagnostics[id] ?? []
const hasError = (id: string): boolean => issues(id).some(item => item.severity === 'error')
const issueTitle = (id: string): string => issues(id).map(item => `${item.severity}: ${item.message}`).join('\n')
const typeLabel = (type: string): string =>
  ({ conclusion: '結論', assertion: '主張', question: '問い', evidence: '根拠', hypothesis: '仮説' } as Record<string, string>)[type] ?? type
const statusLabel = (status: string): string =>
  ({ confirmed: '確認済', hypothesis: '仮説', missing: '不足', rejected: '不採用' } as Record<string, string>)[status] ?? status
</script>

<template>
  <ul class="tree" role="tree">
    <li v-for="node in nodes" :key="node.id" role="treeitem" :aria-selected="node.id === selectedId" :aria-expanded="node.children.length ? !isCollapsed(node.id) : undefined">
      <div class="node-row" :class="{ selected: node.id === selectedId }" :style="{ paddingLeft: `${depth * 16}px` }">
        <button
          v-if="node.children.length"
          type="button"
          class="toggle"
          :aria-label="isCollapsed(node.id) ? `${node.id} を展開` : `${node.id} を折りたたむ`"
          :aria-expanded="!isCollapsed(node.id)"
          @click="emit('toggle', node.id)"
        >{{ isCollapsed(node.id) ? '▸' : '▾' }}</button>
        <span v-else class="toggle-spacer" aria-hidden="true"></span>
        <button type="button" class="node-select" :aria-label="`${node.type} ${node.text}`" @click="emit('select', node.id)">
          <span class="node-id">{{ node.id }}</span>
          <span class="type-badge" :class="`type-${node.type}`">{{ typeLabel(node.type) }}</span>
          <span v-if="node.status" class="status-badge" :class="`status-${node.status}`">{{ statusLabel(node.status) }}</span>
          <span class="node-text">{{ node.text }}</span>
          <span v-if="issues(node.id).length" class="issue" :class="{ error: hasError(node.id) }" :title="issueTitle(node.id)">
            {{ hasError(node.id) ? '!' : '⚠' }}
          </span>
        </button>
      </div>
      <NodeTree
        v-if="node.children.length && !isCollapsed(node.id)"
        :nodes="node.children"
        :depth="depth + 1"
        :selected-id="selectedId"
        :collapsed="collapsed"
        :diagnostics="diagnostics"
        @select="emit('select', $event)"
        @toggle="emit('toggle', $event)"
      />
    </li>
  </ul>
</template>
