<script setup>
import PageHeader from '../standard/PageHeader.vue'
const props = defineProps({ title: String, section: String, organization: String, affiliation: String, presenter: String, date: String, logo: String, classification: String, options: Object })
</script>
<template><PageHeader v-bind="props" /></template>
