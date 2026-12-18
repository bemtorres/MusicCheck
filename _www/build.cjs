// Desde la raíz del proyecto, ejecutar node _www/build.cjs tras cambiar HTML o JS.
const fs=require('node:fs')
const lucide=require('lucide-react')
const {renderToStaticMarkup}=require('react-dom/server')
const {createElement}=require('react')
const {compile}=require('@tailwindcss/node')
const {Scanner}=require('@tailwindcss/oxide')
process.chdir(__dirname)
async function build(){
 const source=['index.html','app.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n')
 const names=[...source.matchAll(/(?:data-icon="|icon\(')(\w+)/g)].map(m=>m[1])
 const icons={}
 for(const name of new Set([...names,'Pause','ListMusic'])){
  icons[name]=renderToStaticMarkup(createElement(lucide[name],{'aria-hidden':true}))
 }
 fs.writeFileSync('icons.js','const icons = '+JSON.stringify(icons))
 fs.copyFileSync('../node_modules/lucide-react/LICENSE','lucide-license.txt')
 const sheet=await compile('@import "tailwindcss" source(none);',{base:__dirname,onDependency(){}})
 const scanner=new Scanner({sources:[]})
 const candidates=scanner.scanFiles([{content:source,extension:'html'}])
 fs.writeFileSync('tailwind.css',sheet.build(candidates))
}
build()
