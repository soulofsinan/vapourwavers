// Run with esbuild and three installed. Embed textures for file:// previews.
const fs=require('node:fs');
const photos=['wedding','haldi','mehndi'].map(name=>'data:image/webp;base64,'+fs.readFileSync('assets/'+name+'.webp').toString('base64'));
require('esbuild').buildSync({entryPoints:['src/stage.js'],bundle:true,minify:true,outfile:'assets/stage.js',nodePaths:require.resolve.paths('three'),define:{LOCAL_PHOTOS:JSON.stringify(photos)}});
