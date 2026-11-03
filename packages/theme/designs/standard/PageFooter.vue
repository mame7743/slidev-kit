<script setup>
const props = defineProps({
  department: String,
  documentId: String,
  revision: String,
  pageNumber: [String, Number],
  totalPages: [String, Number],
  logo: String,
  options: { type: Object, default: () => ({}) },
})
</script>

<template>
  <footer>
    <span v-if="!props.options.compact && props.options.logo !== false && logo"><img :src="logo" alt="" class="page-logo"></span>
    <span v-if="!props.options.compact && props.options.department !== false && props.department">{{ props.department }}</span>
    <span v-if="!props.options.compact && props.options.documentId !== false && (props.documentId || props.revision)">{{ props.documentId }} {{ props.revision }}</span>
    <span v-if="props.options.pageNumber !== false">{{ props.pageNumber }}<template v-if="totalPages"> / {{ totalPages }}</template></span>
  </footer>
</template>

<style scoped>
footer {
  display: flex;
  flex-shrink: 0;
  justify-content: space-between;
  margin-top: 14px;
  padding-top: 16px;
  border-top: 1px solid var(--theme-line);
  color: var(--theme-muted);
  font-size: 16px;
}
.page-logo { max-width: 72px; max-height: 24px; object-fit: contain; vertical-align: middle; }
</style>
