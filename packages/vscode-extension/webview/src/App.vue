<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  EVIDENCE_STATUSES,
  STORY_NODE_TYPES,
  type DesignerNotice,
  type DesignerState,
  type EvidenceStatus,
  type HostMessage,
  type StoryEditOperation,
  type StoryNodeType,
  type StoryTreeNode,
} from '../../shared/protocol'
import NodeTree from './NodeTree.vue'
import { vscodeApi, type UiState } from './vscode'

interface Entry {
  node: StoryTreeNode
  depth: number
  parentId: string | null
  siblings: string[]
  index: number
}

const saved = vscodeApi().getState<UiState>() ?? {}
const state = ref<DesignerState | null>(null)
const selectedId = ref(saved.selectedId ?? '')
const collapsed = ref<string[]>(saved.collapsed ?? [])
const notice = ref<DesignerNotice | null>(null)
const deleting = ref(false)
const draft = reactive({
  text: '',
  type: 'assertion' as StoryNodeType,
  status: 'missing' as EvidenceStatus,
  sources: [] as string[],
  newType: 'assertion' as StoryNodeType,
  newText: '',
  newStatus: '' as EvidenceStatus | '',
  convertStatus: '' as EvidenceStatus | '',
  reparentTo: '',
})

const typeLabel = (type: string): string =>
  ({ conclusion: '結論', assertion: '主張', question: '問い', evidence: '根拠', hypothesis: '仮説' } as Record<string, string>)[type] ?? type
const statusLabel = (status: string): string =>
  ({ confirmed: '確認済', hypothesis: '仮説', missing: '不足', rejected: '不採用' } as Record<string, string>)[status] ?? status

function flatten(nodes: StoryTreeNode[], depth = 0, parentId: string | null = null): Entry[] {
  return nodes.flatMap((node, index) => [
    { node, depth, parentId, siblings: nodes.map(item => item.id), index },
    ...flatten(node.children, depth + 1, node.id),
  ])
}

const entries = computed(() => flatten(state.value?.tree ?? []))
const selected = computed(() => entries.value.find(entry => entry.node.id === selectedId.value) ?? null)
const node = computed(() => selected.value?.node ?? null)
const editable = computed(() => state.value?.editable === true)
const storySources = computed(() => state.value?.data?.sources ?? [])
const subtree = computed(() => (node.value && state.value ? state.value.subtrees[node.value.id] : undefined))
const isRoot = computed(() => node.value?.parent === null)

const canMoveUp = computed(() => editable.value && !!node.value && node.value.parent !== null && (selected.value?.index ?? 0) > 0)
const canMoveDown = computed(() => {
  if (!editable.value || !node.value || node.value.parent === null || !selected.value) return false
  return selected.value.index < selected.value.siblings.length - 1
})
const canSaveText = computed(() => editable.value && !!node.value && draft.text.trim().length > 0 && draft.text !== node.value.text)
const canSaveType = computed(() => {
  if (!editable.value || !node.value || draft.type === node.value.type) return false
  return draft.type !== 'evidence' || draft.convertStatus !== ''
})
const canSaveStatus = computed(() => editable.value && node.value?.type === 'evidence' && draft.status !== node.value.status)
const canSaveSources = computed(() => {
  if (!editable.value || !node.value) return false
  const current = [...(node.value.sources ?? [])].sort().join(',')
  const next = [...draft.sources].sort().join(',')
  return current !== next
})
const reparentCandidates = computed(() => {
  if (!node.value) return []
  const excluded = new Set([node.value.id, ...(subtree.value?.ids ?? [])])
  return entries.value.filter(entry => !excluded.has(entry.node.id))
})
const canSaveReparent = computed(
  () => editable.value && !!node.value && !!draft.reparentTo && draft.reparentTo !== node.value.parent && reparentCandidates.value.some(entry => entry.node.id === draft.reparentTo),
)
const canAddChild = computed(() => {
  if (!editable.value || !node.value || draft.newText.trim().length === 0) return false
  return draft.newType !== 'evidence' || draft.newStatus !== ''
})
const canDelete = computed(() => editable.value && !!node.value && node.value.parent !== null && subtree.value?.allowed === true)
const typeOptions = computed<readonly StoryNodeType[]>(() => (isRoot.value ? ['conclusion'] : STORY_NODE_TYPES))

watch(
  () => [node.value?.id, node.value?.text, node.value?.type, node.value?.status, (node.value?.sources ?? []).join(',')].join('|'),
  () => {
    if (!node.value) return
    draft.text = node.value.text
    draft.type = node.value.type
    draft.status = node.value.status ?? 'missing'
    draft.sources = [...(node.value.sources ?? [])]
    draft.reparentTo = ''
    draft.convertStatus = ''
    deleting.value = false
  },
  { immediate: true },
)

watch(
  [selectedId, collapsed],
  () => vscodeApi().setState<UiState>({ selectedId: selectedId.value, collapsed: [...collapsed.value] }),
  { deep: true },
)

function send(operation: StoryEditOperation): void {
  if (!state.value?.editable) return
  vscodeApi().postMessage({ type: 'edit', revision: state.value.revision, operation })
}

function selectNode(id: string): void {
  selectedId.value = id
}

function toggleNode(id: string): void {
  collapsed.value = collapsed.value.includes(id) ? collapsed.value.filter(item => item !== id) : [...collapsed.value, id]
}

function saveText(): void {
  if (!canSaveText.value || !node.value) return
  send({ op: 'update-text', id: node.value.id, text: draft.text })
}

function saveType(): void {
  if (!canSaveType.value || !node.value) return
  if (draft.type === 'evidence' && draft.convertStatus) send({ op: 'update-type', id: node.value.id, type: 'evidence', status: draft.convertStatus })
  else send({ op: 'update-type', id: node.value.id, type: draft.type })
}

function saveStatus(): void {
  if (!canSaveStatus.value || !node.value) return
  send({ op: 'set-evidence-status', id: node.value.id, status: draft.status })
}

function saveSources(): void {
  if (!canSaveSources.value || !node.value) return
  send({ op: 'set-sources', id: node.value.id, sources: [...draft.sources] })
}

function addChild(): void {
  if (!canAddChild.value || !node.value) return
  send({
    op: 'add-node',
    parentId: node.value.id,
    type: draft.newType,
    text: draft.newText,
    ...(draft.newType === 'evidence' && draft.newStatus ? { status: draft.newStatus } : {}),
  })
  draft.newText = ''
}

function move(direction: 'up' | 'down'): void {
  if (!node.value || (direction === 'up' ? !canMoveUp.value : !canMoveDown.value)) return
  send({ op: 'reorder-node', id: node.value.id, direction })
}

function reparent(): void {
  if (!canSaveReparent.value || !node.value) return
  send({ op: 'reparent-node', id: node.value.id, parentId: draft.reparentTo })
}

function deleteNode(): void {
  if (!canDelete.value || !node.value) return
  send({ op: 'delete-node', id: node.value.id })
  deleting.value = false
}

function showSource(): void {
  vscodeApi().postMessage({ type: 'show-source' })
}

function onMessage(event: MessageEvent): void {
  const message = event.data as HostMessage
  if (!message || typeof message !== 'object') return
  if (message.type === 'notice') {
    notice.value = message
    return
  }
  if (message.type !== 'state' || !Array.isArray(message.tree)) return
  state.value = message
  if (message.selectId) selectedId.value = message.selectId
  const ids = new Set(flatten(message.tree).map(entry => entry.node.id))
  if (selectedId.value && !ids.has(selectedId.value)) selectedId.value = ''
  if (!notice.value || notice.value.severity !== 'error') notice.value = null
}

onMounted(() => {
  window.addEventListener('message', onMessage)
  vscodeApi().postMessage({ type: 'ready' })
})

onBeforeUnmount(() => window.removeEventListener('message', onMessage))
</script>

<template>
  <div class="app">
    <header class="toolbar">
      <div class="heading">
        <strong class="file-name">{{ state?.fileName ?? 'Story' }}</strong>
        <span v-if="state?.data" class="story-title">{{ state.data.title }}</span>
      </div>
      <div class="toolbar-actions">
        <span v-if="state" class="revision" :title="`TextDocument version ${state.revision}`">rev {{ state.revision }}</span>
        <button type="button" class="secondary" @click="showSource">Markdownを開く</button>
      </div>
    </header>

    <p class="scope-note">
      導入と結びはピラミッドの外側です。ここでは本文の結論・主張・問い・根拠だけを編集します。Markdown本文・出典定義・スライド構成は変更しません。
    </p>

    <p v-if="notice" class="notice" :class="notice.severity" role="status">
      {{ notice.message }}
      <button type="button" class="link" @click="notice = null">閉じる</button>
    </p>

    <div v-if="state && !state.editable" class="invalid" role="alert">
      <strong>構造が無効なため読み取り専用です。</strong>
      <span>Markdownのfrontmatterを直接修正してください。この画面から自動修正・正規化は行いません。</span>
      <ul v-if="state.diagnostics.length" class="diagnostic-list">
        <li v-for="(item, index) in state.diagnostics" :key="`${item.path}-${index}`" :class="item.severity">
          <code>{{ item.path }}</code> {{ item.message }}
        </li>
      </ul>
      <button type="button" @click="showSource">Markdownを開く</button>
    </div>

    <main class="panes">
      <section class="tree-pane" aria-label="Storyツリー">
        <h2>論理ツリー</h2>
        <NodeTree
          v-if="state && state.tree.length"
          :nodes="state.tree"
          :depth="0"
          :selected-id="selectedId"
          :collapsed="collapsed"
          :diagnostics="state.nodeDiagnostics"
          @select="selectNode"
          @toggle="toggleNode"
        />
        <p v-else class="empty">表示できるノードがありません。</p>
        <ul v-if="state?.storyDiagnostics.length" class="story-diagnostics">
          <li v-for="(item, index) in state.storyDiagnostics" :key="`${item.code}-${index}`" :class="item.severity">
            <code>{{ item.path }}</code> {{ item.message }}
          </li>
        </ul>
      </section>

      <section v-if="node" class="detail-pane" aria-label="選択ノードの詳細">
        <h2>ノード <code>{{ node.id }}</code></h2>
        <dl class="facts">
          <div><dt>種別</dt><dd>{{ typeLabel(node.type) }} <code>{{ node.type }}</code></dd></div>
          <div><dt>親</dt><dd><code>{{ node.parent ?? '(ルート)' }}</code></dd></div>
          <div><dt>並び順</dt><dd>{{ node.order }}</dd></div>
          <div v-if="node.status"><dt>根拠の状態</dt><dd>{{ statusLabel(node.status) }} <code>{{ node.status }}</code></dd></div>
        </dl>

        <form class="field" @submit.prevent="saveText">
          <label :for="`text-${node.id}`">テキスト（主張・問い・根拠の内容）</label>
          <textarea :id="`text-${node.id}`" v-model="draft.text" rows="4" :disabled="!editable"></textarea>
          <button type="submit" :disabled="!canSaveText">テキストを適用</button>
        </form>

        <form class="field" @submit.prevent="saveType">
          <label :for="`type-${node.id}`">種別</label>
          <select :id="`type-${node.id}`" v-model="draft.type" :disabled="!editable || isRoot">
            <option v-for="option in typeOptions" :key="option" :value="option">{{ typeLabel(option) }} ({{ option }})</option>
          </select>
          <p v-if="isRoot" class="hint">結論はルートです。種別は変更できません。</p>
          <template v-if="draft.type === 'evidence' && node.type !== 'evidence'">
            <label :for="`type-status-${node.id}`">根拠の状態（明示的に選択）</label>
            <select :id="`type-status-${node.id}`" v-model="draft.convertStatus" :disabled="!editable">
              <option value="">選択してください</option>
              <option v-for="option in EVIDENCE_STATUSES" :key="option" :value="option">{{ statusLabel(option) }} ({{ option }})</option>
            </select>
            <p class="hint">根拠へ変更するときは状態を自動推測しません。</p>
          </template>
          <button type="submit" :disabled="!canSaveType">種別を適用</button>
        </form>

        <form v-if="node.type === 'evidence'" class="field" @submit.prevent="saveStatus">
          <label :for="`status-${node.id}`">根拠の状態</label>
          <select :id="`status-${node.id}`" v-model="draft.status" :disabled="!editable">
            <option v-for="option in EVIDENCE_STATUSES" :key="option" :value="option">{{ statusLabel(option) }} ({{ option }})</option>
          </select>
          <p class="hint">confirmed は事実確認の結果ではなく、利用者が確認済みとして記録した状態です。自動では変更しません。</p>
          <button type="submit" :disabled="!canSaveStatus">状態を適用</button>
        </form>

        <form v-if="storySources.length" class="field" @submit.prevent="saveSources">
          <span class="field-label">出典の参照</span>
          <label v-for="source in storySources" :key="source.id" class="checkbox">
            <input v-model="draft.sources" type="checkbox" :value="source.id" :disabled="!editable" />
            <span>{{ source.title }} <code>{{ source.id }}</code></span>
          </label>
          <button type="submit" :disabled="!canSaveSources">出典を適用</button>
        </form>
        <p v-else class="hint">このStoryには出典が定義されていません。出典はMarkdownで追加できます。</p>

        <div class="field">
          <span class="field-label">並び順</span>
          <div class="button-row">
            <button type="button" :disabled="!canMoveUp" aria-label="同じ親の中で上へ移動" @click="move('up')">上へ</button>
            <button type="button" :disabled="!canMoveDown" aria-label="同じ親の中で下へ移動" @click="move('down')">下へ</button>
          </div>
          <p v-if="isRoot" class="hint">結論はルートなので兄弟内の並べ替えはありません。</p>
        </div>

        <form class="field" @submit.prevent="reparent">
          <label :for="`parent-${node.id}`">親を変更</label>
          <select :id="`parent-${node.id}`" v-model="draft.reparentTo" :disabled="!editable || isRoot">
            <option value="">選択してください</option>
            <option v-for="entry in reparentCandidates" :key="entry.node.id" :value="entry.node.id">
              {{ entry.node.id }} — {{ entry.node.text }}
            </option>
          </select>
          <p class="hint">自身の子孫は循環になるため候補に表示しません。移動先では末尾に並びます。</p>
          <button type="submit" :disabled="!canSaveReparent">親を適用</button>
        </form>

        <form class="field" @submit.prevent="addChild">
          <label :for="`new-type-${node.id}`">子ノードを追加</label>
          <select :id="`new-type-${node.id}`" v-model="draft.newType" :disabled="!editable">
            <option v-for="option in STORY_NODE_TYPES.filter(item => item !== 'conclusion')" :key="option" :value="option">
              {{ typeLabel(option) }} ({{ option }})
            </option>
          </select>
          <select v-if="draft.newType === 'evidence'" v-model="draft.newStatus" :disabled="!editable" aria-label="根拠の状態">
            <option value="">状態を選択してください</option>
            <option v-for="option in EVIDENCE_STATUSES" :key="option" :value="option">{{ statusLabel(option) }} ({{ option }})</option>
          </select>
          <textarea v-model="draft.newText" rows="2" :disabled="!editable" aria-label="子ノードのテキスト" placeholder="主張・問い・根拠の内容"></textarea>
          <p class="hint">安定した一意IDは自動で採番されます（例: a-1f3c9d20）。</p>
          <button type="submit" :disabled="!canAddChild">子ノードを追加</button>
        </form>

        <div class="field danger">
          <span class="field-label">削除</span>
          <p v-if="isRoot" class="hint">結論はルートのため削除できません。</p>
          <template v-else>
            <p v-if="subtree && subtree.count > 0" class="warning">
              このノードを削除すると、子孫 {{ subtree.count }} 件（{{ subtree.ids.join(', ') }}）も一緒に削除されます。Markdownの本文と出典は残ります。
            </p>
            <p v-else class="hint">子孫はありません。このノードだけを削除します。</p>
            <div v-if="!deleting" class="button-row">
              <button type="button" class="danger" :disabled="!canDelete" @click="deleting = true">削除の確認へ</button>
            </div>
            <div v-else class="button-row">
              <button type="button" class="danger" @click="deleteNode">削除する</button>
              <button type="button" class="secondary" @click="deleting = false">やめる</button>
            </div>
          </template>
        </div>
      </section>

      <section v-else class="detail-pane empty" aria-label="ノード未選択">
        <p>左のツリーからノードを選択してください。</p>
      </section>
    </main>

    <details v-if="state?.body" class="body-preview">
      <summary>Markdown本文（読み取り専用・変更しません）</summary>
      <pre>{{ state.body }}</pre>
    </details>
  </div>
</template>
