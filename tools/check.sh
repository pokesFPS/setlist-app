#!/bin/zsh
# tools/check.sh [names…]   builds, then runs the checks in tools/checks in WebKit, each with a server of its own, at most three at once.
cd ${0:a:h}/..; export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer; mkdir -p .shots
npx vite build --logLevel error || exit 1
[[ .shots/webkit -nt tools/webkit.swift ]] || swiftc -O -o .shots/webkit tools/webkit.swift || exit 1
names=($@); (( $#names )) || names=(${(f)"$(ls tools/checks | grep -v -e helpers -e live | sed 's/\.js$//')"})
one() {
  # Emptied here and not by the server's own start, which comes a moment later: until then, "ready" from the last time would be read.
  local port=$1 n=$2; : > .shots/$n.server; PORT=$port node tools/serve.mjs > .shots/$n.server 2>&1 & local s=$!
  for i in {1..200}; do grep -q ready .shots/$n.server && break; sleep 0.1; done
  .shots/webkit http://localhost:$port/ tools/checks/$n.js .shots > .shots/$n.log 2>&1; kill $s; echo "== $n"; cat .shots/$n.log; grep -v -e '^http' -e '^ready' .shots/$n.server
}
port=47991; for n in $names; do while (( $(jobs -r | wc -l) >= 3 )); do sleep 0.1; done; p=$((port++)); one $p $n & done; wait
