#!/bin/bash
# 在模拟 iPhone 里装上、跑一遍、截图、收日志
set -x
OUT=$PWD/out; mkdir -p $OUT/files; APP=$(find dd/Build/Products/Debug-iphonesimulator -maxdepth 1 -name '*.app' | head -1); B=com.svsjehhshshssn.chupian
D=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']; r=[(k,x) for k,v in d.items() if 'iOS' in k for x in v if x['name'].startswith('iPhone')]; r.sort(key=lambda q:([int(n) for n in q[0].split('iOS-')[1].split('-')],'Pro' in q[1]['name'] and 'Max' not in q[1]['name'])); print(r[-1][1]['udid']); print(r[-1][0],r[-1][1]['name'],file=sys.stderr)")
xcrun simctl boot $D; xcrun simctl bootstatus $D -b > /dev/null
xcrun simctl install $D "$APP" || exit 1
for p in camera microphone photos-add photos; do xcrun simctl privacy $D grant $p $B; done
curl -sSfL -o $OUT/in.jpg https://storage.googleapis.com/mediapipe-assets/portrait.jpg
rm -f $OUT/log.txt
SIMCTL_CHILD_CP_IMG=$OUT/in.jpg SIMCTL_CHILD_CP_JS=$PWD/test/run.js SIMCTL_CHILD_CP_LOG=$OUT/log.txt SIMCTL_CHILD_CP_OUT=$OUT/files xcrun simctl launch $D $B
set +x; S=$(date +%s); seen=0
# 记下网页那个进程和显卡进程各占多少内存
( while true; do for p in $(pgrep -f 'WebKit.(WebContent|GPU)'); do n=$(ps -o comm= -p $p | sed 's/.*WebKit\.//'); f=$(sudo footprint -p $p 2>/dev/null | grep -Eo 'phys_footprint(_peak)?: [0-9.]+ [KMG]B' | tr '\n' ' '); echo "$(( $(date +%s) - S ))s $n $p rss=$(( $(ps -o rss= -p $p) / 1024 ))MB $f | $(tail -1 $OUT/log.txt 2>/dev/null | cut -c1-60)"; done; sleep 2; done >> $OUT/mem.txt 2>&1 ) & MEM=$!
while [ $(( $(date +%s) - S )) -lt ${1:-780} ]; do
  sleep 1; [ -f $OUT/log.txt ] || continue
  while read -r n; do seen=$((seen+1)); xcrun simctl io $D screenshot $OUT/$seen-$n.png >/dev/null 2>&1; done < <(grep '^js SHOT' $OUT/log.txt | awk '{print $3}' | tail -n +$((seen+1)))
  grep -q '^js DONE' $OUT/log.txt && break
done
kill $MEM; xcrun simctl io $D screenshot $OUT/99-end.png >/dev/null 2>&1
M=~/Library/Developer/CoreSimulator/Devices/$D/data/Media/DCIM; find $M -name 'IMG_*' -newer $OUT/in.jpg | while read -r f; do ls -la "$f"; sips -g pixelWidth -g pixelHeight "$f" 2>/dev/null | tail -2; done > $OUT/album.txt 2>&1; cat $OUT/album.txt
ls ~/Library/Logs/DiagnosticReports/ | grep -i chupian && cp ~/Library/Logs/DiagnosticReports/*hupian* $OUT/ ; cat $OUT/log.txt
for f in $OUT/*.png; do sips -Z 1100 $f >/dev/null; done; exit 0
