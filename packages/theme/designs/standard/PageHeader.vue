<script setup>
const props = defineProps({
  title: String,
  section: String,
  organization: String,
  affiliation: String,
  presenter: String,
  date: String,
  logo: String,
  classification: String,
  options: { type: Object, default: () => ({}) },
})
</script>

<template>
  <header>
    <span v-if="props.options.section !== false && (section || (props.options.organization !== false && (affiliation || organization)))">{{ section || affiliation || organization }}<template v-if="!props.options.compact && props.options.presenter !== false && presenter"> · {{ presenter }}</template></span>
    <span v-if="!props.options.compact && ((props.options.date !== false && date) || (props.options.classification !== false && classification) || (props.options.logo !== false && logo))">
      <img v-if="props.options.logo !== false && logo" :src="logo" alt="" class="page-logo">
      <span v-if="props.options.date !== false && date">{{ date }}</span>
      <span v-if="props.options.classification !== false && classification">{{ classification }}</span>
    </span>
  </header>
  <div v-if="title && props.options.title !== false" class="page-title-block"><h1>{{ title }}</h1></div>
</template>

<style scoped>
header {
  display: flex;
  flex-shrink: 0;
  justify-content: space-between;
  padding-bottom: 20px;
  color: var(--theme-muted);
  font-size: 16px;
}
.page-title-block { flex-shrink: 0; margin: 0 0 28px; }
.page-logo { max-width: 72px; max-height: 24px; object-fit: contain; vertical-align: middle; margin-right: 8px; }
.page-title-block h1 {
  margin: 0;
  padding-bottom: 18px;
  border-bottom: 3px solid var(--theme-accent);
  font-size: 38px;
  font-weight: 700;
  line-height: 1.35;
}
</style>
