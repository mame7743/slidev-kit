<script setup>
import PageFooter from '../standard/PageFooter.vue'
const props = defineProps({ department: String, documentId: String, revision: String, pageNumber: [String, Number], totalPages: [String, Number], logo: String, options: Object })
</script>
<template><PageFooter v-bind="props" /></template>
