<script setup lang="ts">
import DOMPurify from 'dompurify'
import hljs from 'highlight.js/lib/core'
import css from 'highlight.js/lib/languages/css'
import javascript from 'highlight.js/lib/languages/javascript'
import xml from 'highlight.js/lib/languages/xml'
import MarkdownIt from 'markdown-it'
import { computed, onBeforeUnmount, ref } from 'vue'

const props = defineProps<{
  content: string
}>()

interface MarkdownRenderEnvironment {
  codeBlocks: string[]
  copiedIndex?: number
}

interface CodeLanguage {
  className: 'html' | 'css' | 'javascript'
  highlightName: 'xml' | 'css' | 'javascript'
  label: 'HTML' | 'CSS' | 'JavaScript'
}

const languageAliases: Record<string, CodeLanguage> = {
  html: { className: 'html', highlightName: 'xml', label: 'HTML' },
  htm: { className: 'html', highlightName: 'xml', label: 'HTML' },
  xml: { className: 'html', highlightName: 'xml', label: 'HTML' },
  xhtml: { className: 'html', highlightName: 'xml', label: 'HTML' },
  css: { className: 'css', highlightName: 'css', label: 'CSS' },
  js: { className: 'javascript', highlightName: 'javascript', label: 'JavaScript' },
  jsx: { className: 'javascript', highlightName: 'javascript', label: 'JavaScript' },
  mjs: { className: 'javascript', highlightName: 'javascript', label: 'JavaScript' },
  cjs: { className: 'javascript', highlightName: 'javascript', label: 'JavaScript' },
  javascript: { className: 'javascript', highlightName: 'javascript', label: 'JavaScript' },
  ecmascript: { className: 'javascript', highlightName: 'javascript', label: 'JavaScript' },
}

hljs.registerLanguage('xml', xml)
hljs.registerLanguage('css', css)
hljs.registerLanguage('javascript', javascript)

const markdown = new MarkdownIt({
  html: false,
  breaks: true,
  linkify: true,
  typographer: false,
})

const defaultLinkOpen = markdown.renderer.rules.link_open

markdown.renderer.rules.link_open = (tokens, index, options, environment, renderer) => {
  tokens[index].attrSet('target', '_blank')
  tokens[index].attrSet('rel', 'noopener noreferrer')

  return defaultLinkOpen
    ? defaultLinkOpen(tokens, index, options, environment, renderer)
    : renderer.renderToken(tokens, index, options)
}

markdown.renderer.rules.table_open = () =>
  '<div class="markdown-table-scroll" role="region" aria-label="表格内容" tabindex="0"><table>'
markdown.renderer.rules.table_close = () => '</table></div>'

markdown.renderer.rules.fence = (tokens, index, _options, environment) => {
  const token = tokens[index]
  const renderEnvironment = environment as MarkdownRenderEnvironment
  const declaredLanguage = token.info.trim().split(/\s+/, 1)[0]?.toLowerCase() || ''
  const language = languageAliases[declaredLanguage]
  const codeIndex = renderEnvironment.codeBlocks.push(token.content) - 1
  const highlightedCode = language
    ? hljs.highlight(token.content, {
        language: language.highlightName,
        ignoreIllegals: true,
      }).value
    : markdown.utils.escapeHtml(token.content)
  const className = language?.className || 'plain'
  const fallbackLabel = declaredLanguage
    .replace(/[^a-z0-9_+#.-]/g, '')
    .slice(0, 24)
    .toUpperCase()
  const label = language?.label || fallbackLabel || 'CODE'
  const copyLabel = renderEnvironment.copiedIndex === codeIndex ? '已复制' : '复制'

  return `<div class="markdown-code-block markdown-code-block--${className}">
    <div class="markdown-code-block__header">
      <span>${markdown.utils.escapeHtml(label)}</span>
      <button type="button" data-code-index="${codeIndex}" aria-label="复制 ${markdown.utils.escapeHtml(label)} 代码" aria-live="polite">${copyLabel}</button>
    </div>
    <pre tabindex="0" aria-label="${markdown.utils.escapeHtml(label)} 代码"><code class="hljs language-${className}">${highlightedCode}</code></pre>
  </div>`
}

const copiedIndex = ref<number>()
let copiedResetTimer: number | undefined

const rendered = computed(() => {
  const environment: MarkdownRenderEnvironment = {
    codeBlocks: [],
    copiedIndex: copiedIndex.value,
  }
  const parsed = markdown.render(props.content, environment)
  const html = DOMPurify.sanitize(parsed, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['aria-label', 'aria-live', 'data-code-index', 'rel', 'role', 'tabindex', 'target'],
  })

  return { codeBlocks: environment.codeBlocks, html }
})

function clearCopiedResetTimer() {
  if (copiedResetTimer !== undefined) {
    window.clearTimeout(copiedResetTimer)
    copiedResetTimer = undefined
  }
}

async function handleContentClick(event: MouseEvent) {
  const target = event.target instanceof Element ? event.target : null
  const copyButton = target?.closest<HTMLButtonElement>('[data-code-index]')

  if (!copyButton) {
    return
  }

  const codeIndex = Number(copyButton.dataset.codeIndex)
  const code = rendered.value.codeBlocks[codeIndex]

  if (!Number.isSafeInteger(codeIndex) || code === undefined) {
    return
  }

  try {
    await navigator.clipboard.writeText(code)
    copiedIndex.value = codeIndex
    clearCopiedResetTimer()
    copiedResetTimer = window.setTimeout(() => {
      copiedIndex.value = undefined
      copiedResetTimer = undefined
    }, 1600)
  } catch {
    copyButton.focus()
  }
}

onBeforeUnmount(clearCopiedResetTimer)
</script>

<template>
  <!-- markdown-it output is sanitized immediately before it reaches the DOM. -->
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div class="markdown-message" @click="handleContentClick" v-html="rendered.html"></div>
</template>

<style scoped>
.markdown-message {
  min-width: 0;
  max-width: 100%;
  color: #263f58;
  font-size: 13px;
  line-height: 1.78;
  overflow-wrap: anywhere;
}

.markdown-message :deep(> :first-child) {
  margin-top: 0;
}

.markdown-message :deep(> :last-child) {
  margin-bottom: 0;
}

.markdown-message :deep(p) {
  margin: 0 0 12px;
  white-space: normal;
}

.markdown-message :deep(h1),
.markdown-message :deep(h2),
.markdown-message :deep(h3),
.markdown-message :deep(h4) {
  margin: 20px 0 8px;
  color: #0b2038;
  font-family: var(--workspace-display, Bahnschrift, 'Microsoft YaHei UI', sans-serif);
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0;
}

.markdown-message :deep(h1) {
  font-size: 17px;
}

.markdown-message :deep(h2) {
  padding-bottom: 6px;
  font-size: 15px;
  border-bottom: 1px solid rgb(23 55 84 / 12%);
}

.markdown-message :deep(h3) {
  font-size: 14px;
}

.markdown-message :deep(h4) {
  font-size: 13px;
}

.markdown-message :deep(strong) {
  color: #102f4d;
  font-weight: 720;
}

.markdown-message :deep(em) {
  color: #536c82;
}

.markdown-message :deep(a) {
  color: #1768e5;
  font-weight: 620;
  text-decoration: underline;
  text-decoration-color: rgb(23 104 229 / 34%);
  text-underline-offset: 3px;
}

.markdown-message :deep(a:hover) {
  color: #0d4db8;
  text-decoration-color: currentcolor;
}

.markdown-message :deep(ul),
.markdown-message :deep(ol) {
  display: grid;
  gap: 5px;
  margin: 10px 0 14px;
  padding-left: 21px;
}

.markdown-message :deep(li) {
  padding-left: 2px;
}

.markdown-message :deep(li::marker) {
  color: #1768e5;
  font-family: var(--workspace-copy, Aptos, 'PingFang SC', sans-serif);
  font-weight: 700;
}

.markdown-message :deep(blockquote) {
  margin: 12px 0 14px;
  padding: 10px 13px;
  color: #456075;
  background: #f2faf8;
  border-left: 3px solid #39d6bd;
}

.markdown-message :deep(blockquote p) {
  margin: 0;
}

.markdown-message :deep(code) {
  font-family: 'Cascadia Code', 'SFMono-Regular', Consolas, monospace;
  font-size: 0.92em;
}

.markdown-message :deep(:not(pre) > code) {
  padding: 2px 5px;
  color: #0d4f88;
  background: #edf4fa;
  border: 1px solid #dbe8f2;
  border-radius: 5px;
}

.markdown-message :deep(.markdown-table-scroll) {
  max-width: 100%;
  margin: 13px 0 16px;
  overflow-x: auto;
  border: 1px solid rgb(23 55 84 / 13%);
  border-radius: 7px;
}

.markdown-message :deep(table) {
  width: 100%;
  min-width: 360px;
  border-collapse: collapse;
  font-size: 12px;
  line-height: 1.55;
}

.markdown-message :deep(th),
.markdown-message :deep(td) {
  padding: 8px 10px;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid rgb(23 55 84 / 10%);
}

.markdown-message :deep(th) {
  color: #38536c;
  font-size: 10px;
  font-weight: 720;
  background: #f2f6f8;
}

.markdown-message :deep(tr:last-child td) {
  border-bottom: 0;
}

.markdown-message :deep(hr) {
  height: 1px;
  margin: 18px 0;
  background: rgb(23 55 84 / 13%);
  border: 0;
}

.markdown-message :deep(.markdown-code-block) {
  max-width: 100%;
  margin: 14px 0 17px;
  overflow: hidden;
  color: #d7e5f2;
  background: #101c2b;
  border: 1px solid #29435f;
  border-radius: 8px;
  box-shadow: 0 10px 24px rgb(11 32 56 / 12%);
}

.markdown-message :deep(.markdown-code-block__header) {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 35px;
  padding: 4px 7px 4px 12px;
  color: #9eb3c6;
  background: #17283b;
  border-bottom: 1px solid #29435f;
}

.markdown-message :deep(.markdown-code-block__header > span) {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  font-family: 'Cascadia Code', 'SFMono-Regular', Consolas, monospace;
  font-size: 9px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.markdown-message :deep(.markdown-code-block__header > span::before) {
  width: 7px;
  height: 7px;
  background: #8fa5b9;
  border-radius: 50%;
  content: '';
}

.markdown-message :deep(.markdown-code-block--html .markdown-code-block__header > span::before) {
  background: #e86b83;
}

.markdown-message :deep(.markdown-code-block--css .markdown-code-block__header > span::before) {
  background: #62adff;
}

.markdown-message
  :deep(.markdown-code-block--javascript .markdown-code-block__header > span::before) {
  background: #f0c85a;
}

.markdown-message :deep(.markdown-code-block__header button) {
  flex: 0 0 auto;
  min-width: 48px;
  height: 26px;
  padding: 0 9px;
  color: #aec2d4;
  font-family: var(--workspace-copy, Aptos, 'PingFang SC', sans-serif);
  font-size: 10px;
  font-weight: 650;
  cursor: pointer;
  background: transparent;
  border: 1px solid #3b556e;
  border-radius: 6px;
  transition:
    color 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease;
}

.markdown-message :deep(.markdown-code-block__header button:hover) {
  color: #fff;
  background: #243a50;
  border-color: #55718c;
}

.markdown-message :deep(.markdown-code-block__header button:focus-visible),
.markdown-message :deep(.markdown-code-block pre:focus-visible),
.markdown-message :deep(.markdown-table-scroll:focus-visible) {
  outline: 2px solid #62adff;
  outline-offset: -2px;
}

.markdown-message :deep(.markdown-code-block pre) {
  max-width: 100%;
  margin: 0;
  overflow: auto;
  background: #101c2b;
  scrollbar-color: #46627d #101c2b;
  scrollbar-width: thin;
}

.markdown-message :deep(.markdown-code-block pre code) {
  display: block;
  width: max-content;
  min-width: 100%;
  padding: 14px 15px 16px;
  color: #d7e5f2;
  font-size: 11px;
  line-height: 1.72;
  tab-size: 2;
  white-space: pre;
  background: transparent;
}

.markdown-message :deep(.hljs-comment),
.markdown-message :deep(.hljs-quote) {
  color: #7890a6;
  font-style: italic;
}

.markdown-message :deep(.hljs-keyword),
.markdown-message :deep(.hljs-selector-tag),
.markdown-message :deep(.hljs-tag),
.markdown-message :deep(.hljs-name) {
  color: #ff86a0;
}

.markdown-message :deep(.hljs-attr),
.markdown-message :deep(.hljs-attribute),
.markdown-message :deep(.hljs-string),
.markdown-message :deep(.hljs-selector-attr) {
  color: #9ee6b8;
}

.markdown-message :deep(.hljs-title),
.markdown-message :deep(.hljs-function),
.markdown-message :deep(.hljs-selector-class),
.markdown-message :deep(.hljs-selector-id) {
  color: #78b7ff;
}

.markdown-message :deep(.hljs-number),
.markdown-message :deep(.hljs-literal),
.markdown-message :deep(.hljs-built_in) {
  color: #f4c86c;
}

.markdown-message :deep(.hljs-variable),
.markdown-message :deep(.hljs-template-variable),
.markdown-message :deep(.hljs-params) {
  color: #cbb6ff;
}

.markdown-message :deep(.hljs-meta),
.markdown-message :deep(.hljs-doctag) {
  color: #63d6cb;
}

@media (max-width: 600px) {
  .markdown-message {
    font-size: 12px;
    line-height: 1.75;
  }

  .markdown-message :deep(h1) {
    font-size: 16px;
  }

  .markdown-message :deep(h2) {
    font-size: 14px;
  }

  .markdown-message :deep(.markdown-code-block pre code) {
    padding: 13px 13px 15px;
    font-size: 10px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .markdown-message :deep(.markdown-code-block__header button) {
    transition: none;
  }
}
</style>
