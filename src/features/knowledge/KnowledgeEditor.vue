<script setup lang="ts">
import { watch } from 'vue'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-vue-next'
import type { TiptapDocument } from '@/types/database'

const props = defineProps<{
  modelValue: TiptapDocument
  editable?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: TiptapDocument]
}>()

const emptyDocument: TiptapDocument = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
}

const editor = useEditor({
  content: props.modelValue ?? emptyDocument,
  editable: props.editable ?? true,
  extensions: [StarterKit.configure({ link: { openOnClick: false } })],
  editorProps: {
    attributes: {
      class: 'tiptap-document',
      spellcheck: 'true',
      'aria-label': '知识笔记正文编辑区',
    },
  },
  onUpdate: ({ editor: currentEditor }) => {
    emit('update:modelValue', currentEditor.getJSON() as TiptapDocument)
  },
})

watch(
  () => props.modelValue,
  (nextValue) => {
    if (!editor.value) return
    const nextDocument = nextValue ?? emptyDocument
    if (JSON.stringify(editor.value.getJSON()) !== JSON.stringify(nextDocument)) {
      editor.value.commands.setContent(nextDocument, { emitUpdate: false })
    }
  },
  { deep: true },
)

watch(
  () => props.editable,
  (editable) => editor.value?.setEditable(editable ?? true),
)

function run(command: () => void): void {
  if (props.editable === false) return
  command()
}
</script>

<template>
  <section class="knowledge-editor" :class="{ 'is-readonly': editable === false }">
    <div v-if="editor && editable !== false" class="knowledge-editor-toolbar" role="toolbar" aria-label="文本格式工具栏">
      <el-tooltip content="撤销" placement="top">
        <el-button text circle aria-label="撤销" :disabled="!editor.can().undo()" @click="run(() => editor?.chain().focus().undo().run())">
          <Undo2 :size="17" />
        </el-button>
      </el-tooltip>
      <el-tooltip content="重做" placement="top">
        <el-button text circle aria-label="重做" @click="run(() => editor?.chain().focus().redo().run())">
          <Redo2 :size="17" />
        </el-button>
      </el-tooltip>
      <span class="toolbar-divider" />
      <el-tooltip content="一级标题" placement="top">
        <el-button text circle aria-label="一级标题" :type="editor.isActive('heading', { level: 1 }) ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleHeading({ level: 1 }).run())">
          <Heading1 :size="17" />
        </el-button>
      </el-tooltip>
      <el-tooltip content="二级标题" placement="top">
        <el-button text circle aria-label="二级标题" :type="editor.isActive('heading', { level: 2 }) ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleHeading({ level: 2 }).run())">
          <Heading2 :size="17" />
        </el-button>
      </el-tooltip>
      <span class="toolbar-divider" />
      <el-tooltip content="粗体" placement="top">
        <el-button text circle aria-label="粗体" :type="editor.isActive('bold') ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleBold().run())">
          <Bold :size="17" />
        </el-button>
      </el-tooltip>
      <el-tooltip content="斜体" placement="top">
        <el-button text circle aria-label="斜体" :type="editor.isActive('italic') ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleItalic().run())">
          <Italic :size="17" />
        </el-button>
      </el-tooltip>
      <el-tooltip content="下划线" placement="top">
        <el-button text circle aria-label="下划线" :type="editor.isActive('underline') ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleUnderline().run())">
          <UnderlineIcon :size="17" />
        </el-button>
      </el-tooltip>
      <el-tooltip content="删除线" placement="top">
        <el-button text circle aria-label="删除线" :type="editor.isActive('strike') ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleStrike().run())">
          <Strikethrough :size="17" />
        </el-button>
      </el-tooltip>
      <span class="toolbar-divider" />
      <el-tooltip content="无序列表" placement="top">
        <el-button text circle aria-label="无序列表" :type="editor.isActive('bulletList') ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleBulletList().run())">
          <List :size="17" />
        </el-button>
      </el-tooltip>
      <el-tooltip content="有序列表" placement="top">
        <el-button text circle aria-label="有序列表" :type="editor.isActive('orderedList') ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleOrderedList().run())">
          <ListOrdered :size="17" />
        </el-button>
      </el-tooltip>
      <el-tooltip content="引用" placement="top">
        <el-button text circle aria-label="引用" :type="editor.isActive('blockquote') ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleBlockquote().run())">
          <Quote :size="17" />
        </el-button>
      </el-tooltip>
      <el-tooltip content="代码块" placement="top">
        <el-button text circle aria-label="代码块" :type="editor.isActive('codeBlock') ? 'primary' : 'default'" @click="run(() => editor?.chain().focus().toggleCodeBlock().run())">
          <Code :size="17" />
        </el-button>
      </el-tooltip>
    </div>
    <EditorContent v-if="editor" :editor="editor" class="knowledge-editor-content" />
    <div v-else class="editor-loading">正在初始化编辑器…</div>
  </section>
</template>

<style scoped>
.knowledge-editor {
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: var(--color-surface);
}
.knowledge-editor-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--color-line);
  background: #fbfcfe;
}
.knowledge-editor-toolbar :deep(.el-button) { margin: 0; }
.toolbar-divider { width: 1px; height: 22px; margin: 0 5px; background: var(--color-line); }
.knowledge-editor-content { min-height: 300px; padding: 18px 20px; }
.knowledge-editor-content :deep(.tiptap-document) { min-height: 260px; outline: none; color: var(--color-text); line-height: 1.8; overflow-wrap: anywhere; }
.knowledge-editor-content :deep(.tiptap-document > * + *) { margin-top: 0.75em; }
.knowledge-editor-content :deep(.tiptap-document h1) { margin: 0.9em 0 0.45em; font-size: 1.65rem; line-height: 1.3; }
.knowledge-editor-content :deep(.tiptap-document h2) { margin: 0.8em 0 0.4em; font-size: 1.35rem; line-height: 1.4; }
.knowledge-editor-content :deep(.tiptap-document ul),
.knowledge-editor-content :deep(.tiptap-document ol) { padding-left: 1.6rem; }
.knowledge-editor-content :deep(.tiptap-document blockquote) { padding-left: 1rem; border-left: 3px solid #c8d5eb; color: #69778c; }
.knowledge-editor-content :deep(.tiptap-document pre) { overflow-x: auto; padding: 12px; border-radius: 8px; background: #f3f5f9; }
.knowledge-editor-content :deep(.tiptap-document code) { padding: 2px 4px; border-radius: 4px; background: #f0f2f6; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.knowledge-editor-content :deep(.tiptap-document pre code) { padding: 0; background: transparent; }
.knowledge-editor-content :deep(.tiptap-document a) { color: var(--color-primary); text-decoration: underline; }
.knowledge-editor-content :deep(.tiptap-document p.is-editor-empty:first-child::before) { float: left; height: 0; color: #a0aabb; content: '开始记录你的知识…'; pointer-events: none; }
.is-readonly .knowledge-editor-content { min-height: 80px; }
.editor-loading { padding: 24px; color: var(--color-muted); font-size: 13px; }
@media (max-width: 640px) {
  .knowledge-editor-content { min-height: 240px; padding: 14px; }
  .knowledge-editor-content :deep(.tiptap-document) { min-height: 200px; }
}
</style>
