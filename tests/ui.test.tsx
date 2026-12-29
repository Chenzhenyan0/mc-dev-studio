import {renderToStaticMarkup} from 'react-dom/server'
import {test,expect} from 'vitest'
import App from '../src/renderer/src/App'
test('离线首屏可见编辑表单、实际配方及数据包版本',()=>{
  const html = renderToStaticMarkup(<App/>)
  expect(html).toContain('minecraft:crafting_shapeless')
  expect(html).toContain('94.1')
  expect(html).toContain('命名空间')
  expect(html).toContain('minecraft:golden_apple')
})
