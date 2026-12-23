// Run with esbuild and three installed. Promo artwork is rendered procedurally.
require('esbuild').buildSync({entryPoints:['src/stage.js'],bundle:true,minify:true,outfile:'assets/stage.js',nodePaths:require.resolve.paths('three')});
