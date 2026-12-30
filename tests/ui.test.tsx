import { test, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import App from '../src/renderer/src/App'
import EmptyWorkspace from '../src/renderer/src/components/EmptyWorkspace'
import { createSampleProject } from '../src/shared/domain/project'
import { useStudio } from '../src/renderer/src/store'

test('首屏离线渲染包含完整中文工作台、版本与三个主区域', () => {
  useStudio.setState({
    project: createSampleProject(),
    revision: 0,
    savedRevision: 0,
    projectPath: null,
    activeRecipeId: 'sample-amethyst-golden-apple',
    view: 'recipes',
    previewTab: 'recipe',
    toasts: []
  })
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain('MC Dev Studio')
  expect(html).toContain('紫晶工坊')
  expect(html).toContain('合成工作台')
  expect(html).toContain('离线物品库')
  expect(html).toContain('实时 JSON 预览')
  expect(html).toContain('筛选配方或产物 ID')
  expect(html).toContain('aria-controls="output-preview"')
  expect(html).toContain('aria-label="合成产物"')
  expect(html).toContain('draggable="true"')
  expect(html).toContain('1.21.11')
  expect(html).toContain('94.1')
  expect(html).toContain('导出数据包')
  expect(html).toContain('完全离线可用')
  expect(html).toContain('扩展')
  expect(html).toContain('Java 版')
})

test('无配方时渲染空白工作台的两种新建入口', () => {
  const html = renderToStaticMarkup(<EmptyWorkspace onAdd={() => undefined} onImport={() => undefined} />)
  expect(html).toContain('从第一个合成配方开始')
  expect(html).toContain('新建有序合成')
  expect(html).toContain('新建无序合成')
  expect(html).toContain('紫晶工坊')
})
