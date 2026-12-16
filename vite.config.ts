import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { resolve } from 'path'

export default defineConfig({
    resolve: {
        alias: {
            'alleo/service': resolve(import.meta.dirname, './node_modules/@withalleo/alleo-widget/dist/service.d.ts'),
            alleo: resolve(import.meta.dirname, './node_modules/@withalleo/alleo-widget/dist/widget.d.ts'),
            alleoWidgetUtils: resolve(import.meta.dirname, './node_modules/@withalleo/alleo-widget/dist/alleoWidgetUtils.ts'),
        },
    },
    plugins: [
        viteSingleFile(),
    ],
})
