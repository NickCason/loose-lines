import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const list = (d, root = d) =>
  (existsSync(d) ? readdirSync(d) : []).flatMap((f) => {
    const p = join(d, f)
    return statSync(p).isDirectory() ? list(p, root) : [relative(root, p).split('\\').join('/')]
  })

const hash = (files) =>
    files
      .reduce((h, f) => h.update(f).update(readFileSync(f)), createHash('sha1'))
      .digest('hex')
      .slice(0, 10),
  inPublic = () => list('public').filter((f) => !/\.(map|txt)$|^share\.jpg$/.test(f)),
  /** Vite marks the names of the code by itself, but not of what is in public/: these go into a folder named after their contents (src/core/file.js). */
  sealed = (f) => /^(car|audio|sheets)\//.test(f)

/** Writes the files of public/, and sw.js: the service worker in src/sw.js with the exact files of this build. */
function offline(seal) {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const code = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html'),
        pub = inPublic(),
        files = ['./', ...code.map((f) => './' + f), ...pub.map((f) => './' + (sealed(f) ? seal + '/' : '') + f)],
        mark = createHash('sha1')
          .update(files.join('\n'))
          .update(hash(['index.html', 'src/sw.js', ...pub.map((f) => join('public', f))]))
          .digest('hex')
          .slice(0, 10)
      for (const f of [...pub, 'share.jpg'])
        this.emitFile({ type: 'asset', fileName: (sealed(f) ? seal + '/' : '') + f, source: readFileSync(join('public', f)) })
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: readFileSync('src/sw.js', 'utf8')
          .replace('= __MINE__', () => '= ' + JSON.stringify('loose-lines-' + mark))
          .replace('= __FILES__', () => '= ' + JSON.stringify(files))
      })
    }
  }
}
export default defineConfig(({ command }) => {
  const seal =
    command === 'build'
      ? hash(
          inPublic()
            .filter(sealed)
            .map((f) => join('public', f))
        )
      : ''
  return {
    base: './',
    plugins: [offline(seal)],
    define: { __SEAL__: JSON.stringify(seal) },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 1500,
      copyPublicDir: false, // offline() puts every file where it belongs
      // Code that is needed later is asked for when it is needed, not announced beforehand: Safari takes an announced file that did not come for the file itself, and then nobody gets into that sheet until the window is shut. (Only the museum is announced. It is wanted at once.)
      modulePreload: {
        resolveDependencies: (file, deps, { hostType }) =>
          hostType === 'html' || /\/(door|hall|gallery)-/.test(file) ? deps : deps.filter((f) => f.endsWith('.css'))
      },
      rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } }
    },
    worker: { format: 'es' },
    optimizeDeps: { include: ['three', 'three/examples/jsm/loaders/GLTFLoader.js'] },
    resolve: { dedupe: ['three'] },
    preview: { allowedHosts: true },
    server: { hmr: false, watch: { ignored: ['**/shots/**', '**/blender/**', '**/docs/**'] } }
  }
})
