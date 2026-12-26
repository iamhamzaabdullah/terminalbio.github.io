#!/bin/sh
# Re-renders the site artwork. Needs gcc and ffmpeg: gcc -O3 -march=native -ffast-math -o g glass-renderer.c -lm -lpthread
# args: form width height antialias zoom x y rotX rotY rotZ firstFrame frames framesInLoop
r(){ n=$1; shift; ./g "$@" 0 1 96 | ffmpeg -y -f rawvideo -pix_fmt rgb24 -s ${2}x${3} -i - $n.png; }
r h-molecule 0 1760 1000 2 1.42 .62 .06 .15 .3 .55
r h-compute 4 1760 1000 2 1.22 .78 .04 .42 .7 0
r h-horizon 5 1760 1000 2 1.00 .74 .05 .75 0 .2
r m-bindfm 6 1000 1100 2 .92 -.05 .16 .1 .55 0
r h-tree 10 1760 1000 2 1.22 .62 .02 .1 .2 0
r m-xuzu 8 1000 1100 2 .86 -.08 .12 .2 .2 .4
r h-cell 1 1760 1000 2 1.30 .80 .04 .2 .3 0
r m-rnx 7 1000 1100 2 .86 0 .14 .2 .3 0
r h-tissue 2 1760 1000 2 1.85 .3 0 1.0 .4 .1
r h-bind 6 1760 1000 2 .98 .42 .20 .1 .55 0
r h-rna 7 1760 1000 2 1.0 .42 .20 .2 .3 0
r h-circuit 9 1760 1000 2 .98 .42 .16 .5 .4 0
r h-patient 3 1760 1000 2 1.10 .82 -.10 0 .5 0
