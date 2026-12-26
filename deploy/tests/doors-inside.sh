# runs inside the container of doors.sh (busybox sh, curl). Without a number: all eight parts side by side
if [ -z "${1:-}" ]; then
  for n in 1 2 3 4 5 6 7 8; do sh "$0" $n > /tmp/part$n 2>&1 & done
  wait
  grep -h FAIL /tmp/part? || true
  grep -E '\[(emerg|crit|alert)\]' /var/log/nginx/error.log && exit 1
  [ "$(grep -l '^RESULT' /tmp/part? | wc -l)" = 8 ] || { echo "a part did not finish"; cat /tmp/part?; exit 1; }
  awk '/^RESULT/ { p += $2; f += $4 } END { print "RESULT: " p " passed, " f " failed"; exit f > 0 }' /tmp/part?
  exit $?
fi
U=http://127.0.0.1 PASS=0 FAIL=0
MD='text/markdown, text/html, */*'
WEB='text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
want() { # name, got, wanted (a shell pattern)
  case "$2" in $3) PASS=$((PASS + 1)) ;; *) FAIL=$((FAIL + 1)); echo "FAIL  $1: got '$2', want '$3'" ;; esac
}
head_of() { curl -s -D - -o /dev/null "$@" | tr -d '\r'; }
h() { printf '%s\n' "$1" | grep -i "^$2:" | cut -d' ' -f2- | tr '\n' '|'; }
st() { printf '%s\n' "$1" | head -n 1 | cut -d' ' -f2; }
type_of() { curl -s -o /dev/null -w '%{http_code} %{content_type}' "$@"; }

if [ "$1" = 1 ]; then
# 1. "/": the card for whoever asks for Markdown, the language page for everybody else
a=$(head_of -H "Accept: $MD" $U/)
want '/ as Markdown' "$(st "$a") $(h "$a" Content-Type)" '200 text/markdown; charset=utf-8|'
want '/ as Markdown, Vary' "$(h "$a" Vary)" '*Accept*'
want '/ as Markdown is the card' "$(curl -s -H "Accept: $MD" $U/ | head -n 1)" '# Shramko Million Moves'
a=$(head_of -H "Accept: $WEB" -H 'Accept-Language: pl' $U/)
want '/ for a browser' "$(st "$a") $(h "$a" Location)" '302 /pl/|'
want '/ Vary' "$(h "$a" Vary)" '*Accept, Accept-Language, User-Agent, Cookie*'
want '/ names the doors' "$(h "$a" Link)" '*/llms.txt*ai-catalog*'
want '/ for curl is the card' "$(type_of $U/)" '200 text/markdown; charset=utf-8'
want '/ for wget is the card' "$(type_of -A 'Wget/1.21' $U/)" '200 text/markdown*'
want '/ for curl that asks for the page' "$(type_of -H 'Accept: text/html' $U/)" '302 *'
want '/ for a crawler' "$(type_of -A 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' $U/)" '302 *'
want '/ for another program' "$(type_of -A 'node' $U/)" '302 *'
fi

if [ "$1" = 2 ]; then
# 2. the language pages
for l in en es pl ru; do
  want "/$l/ for a browser" "$(type_of -H "Accept: $WEB" $U/$l/)" '200 text/html; charset=utf-8'
  want "/$l/ for curl and crawlers (*/*)" "$(type_of $U/$l/)" '200 text/html; charset=utf-8'
  want "/$l/ as Markdown" "$(type_of -H "Accept: $MD" $U/$l/)" '200 text/markdown; charset=utf-8'
  a=$(head_of $U/$l/); want "/$l/ Vary" "$(h "$a" Vary)" '*Accept|*'; want "/$l/ Link" "$(h "$a" Link)" '*describedby*'
  for p in fpv privacy; do
    want "/$l/$p/" "$(type_of $U/$l/$p/)" '200 text/html*'
    want "/$l/$p/ as Markdown" "$(type_of -H "Accept: $MD" $U/$l/$p/)" '200 text/markdown*'
  done
done
want 'Markdown with q=0 is refused' "$(type_of -H 'Accept: text/html, text/markdown;q=0' $U/en/)" '200 text/html*'
want 'html first wants the page' "$(type_of -H 'Accept: text/html, text/markdown;q=0.5' $U/en/)" '200 text/html*'
want 'Markdown behind plain text' "$(type_of -H 'Accept: text/plain;q=0.9, text/markdown;q=1.0' $U/en/)" '200 text/markdown*'
fi

if [ "$1" = 3 ]; then
# 3. the cards
want llms.txt "$(type_of $U/llms.txt)" '200 text/plain; charset=utf-8'
want index.md "$(type_of $U/index.md)" '200 text/markdown; charset=utf-8'
want server-card "$(type_of $U/mcp/server-card)" '200 application/mcp-server-card+json'
want ai-catalog "$(type_of $U/.well-known/ai-catalog.json)" '200 application/ai-catalog+json'
want api-catalog "$(type_of $U/.well-known/api-catalog)" '200 application/linkset+json'
want 'skills index' "$(type_of $U/.well-known/agent-skills/index.json)" '200 application/json'
want SKILL.md "$(type_of $U/.well-known/agent-skills/million-moves/SKILL.md)" '200 text/markdown*'
want 'the digest of the skill' "$(grep -o 'sha256:[0-9a-f]*' /srv/releases/current/.well-known/agent-skills/index.json)" "sha256:$(curl -s $U/.well-known/agent-skills/million-moves/SKILL.md | sha256sum | cut -c1-64)"
want robots.txt "$(type_of $U/robots.txt)" '200 text/plain*'
want sitemap.xml "$(type_of $U/sitemap.xml)" '200 text/xml*'
fi

if [ "$1" = 4 ]; then
# 4. the usual guesses, and an address that is not there
for p in AGENTS.md agents.md llms-full.txt llm.txt .well-known/llms.txt; do a=$(head_of $U/$p); want "/$p" "$(st "$a") $(h "$a" Location)" '301 /llms.txt|'; done
a=$(head_of -H 'Accept-Language: ru' $U/fpv); want /fpv "$(st "$a") $(h "$a" Location)" '302 /ru/fpv/|'
a=$(head_of -H 'Accept-Language: ru' $U/investors); want /investors "$(st "$a") $(h "$a" Location)" '302 /ru/investors/|'
a=$(head_of $U/skill.md); want /skill.md "$(st "$a") $(h "$a" Location)" '301 /.well-known/agent-skills/million-moves/SKILL.md|'
for p in .well-known/mcp.json .well-known/mcp/server-card.json; do a=$(head_of $U/$p); want "/$p" "$(st "$a") $(h "$a" Location)" '301 /mcp/server-card|'; done
want '404 for a browser' "$(type_of -H "Accept: $WEB" $U/nothing-here)" '404 text/html*'
want '404 for an AI' "$(type_of -H "Accept: $MD" $U/nothing-here)" '404 text/markdown*'
want '404 for an AI is short' "$([ "$(curl -s -H "Accept: $MD" $U/nothing-here | wc -c)" -lt 700 ] && echo short)" short
fi

if [ "$1" = 5 ]; then
# 5. what must stay as it was: dotfiles, the world behind the proxy (a small one stands in for it, doors.sh: its answers say X-Was)
want '/.git/config' "$(type_of $U/.git/config)" '404 *'
want '/.well-known/.env' "$(type_of $U/.well-known/.env)" '404 *'
want '/world/ for a browser goes to the world' "$(h "$(head_of -H "Accept: $WEB" $U/world/)" X-Was)" '*GET|'
want '/world/ for an AI is the card' "$(type_of -H "Accept: $MD" "$U/world/?lang=ru")" '200 text/markdown*'
want '/play for an AI goes to the world' "$(h "$(head_of -H "Accept: $MD" $U/play)" X-Was)" '*GET|'
want '/mcp goes to the world' "$(h "$(head_of -X POST $U/mcp)" X-Was)" '*POST|'
want 'the picture of a link goes to the world' "$(h "$(head_of $U/api/world/card/world-p1.png)" X-Was)" '*GET|'
want 'a link with a thing in it goes to the world' "$(h "$(head_of -H "Accept: $WEB" "$U/world/?track=m1&at=5-5")" X-Was)" '*GET|'
want 'also for a reader of previews that takes everything' "$(h "$(head_of -A 'facebookexternalhit/1.1' "$U/world/?m=m1")" X-Was)" '*GET|'
want 'the readable page of a world goes to the world' "$(h "$(head_of -H "Accept: $WEB" $U/world/w/1/)" X-Was)" '*GET|'
want 'and for an AI too' "$(h "$(head_of -H "Accept: $MD" $U/world/w/1/)" X-Was)" '*GET|'
want 'the list of the worlds goes to the world' "$(h "$(head_of $U/world/sitemap.xml)" X-Was)" '*GET|'
want 'robots.txt lets the pictures be read' "$(curl -s $U/robots.txt | grep -c '^Allow: /api/world/card/$')" 1
want '/api/world/health goes to the world' "$(h "$(head_of $U/api/world/health)" X-Was)" '*GET|'
a=$(head_of $U/world/courier.html); want 'the courier has the rules of the world server only' "$(h "$a" X-Was)$(h "$a" Content-Security-Policy)$(h "$a" X-Frame-Options)" '*GET|'
want '/api/nope' "$(type_of $U/api/nope)" '404 application/json*'
fi

if [ "$1" = 6 ]; then
# 6. the full set of security headers on every new kind of answer
for p in / /en/ /index.md /llms.txt /mcp/server-card /.well-known/ai-catalog.json /.well-known/api-catalog /AGENTS.md /skill.md /.well-known/mcp.json /nothing-here; do
  for w in "$MD" "$WEB"; do a=$(head_of -H "Accept: $w" $U$p); for k in X-Content-Type-Options Referrer-Policy X-Frame-Options Permissions-Policy Content-Security-Policy; do want "$k on $p" "$(h "$a" $k)" '?*'; done; done
done
fi

if [ "$1" = 7 ]; then
# 7. the page of the owner: whoever has no cookie of it hears the same as at any address that does not exist, word for word and header for header
G=ggggggggggggggggggggggggggggggggggggggggggg
same() { curl -s -D - "$@" | tr -d '\r' | grep -vi '^\(date\|etag\):' | sort | md5sum; }
n=$(same -H "Accept: $WEB" $U/nothing-here)
for p in /admin /admin/ /admin/in/$G /admin/page.js /admin/x; do want "$p for a stranger" "$(same -H "Accept: $WEB" $U$p)" "$n"; done
want '/admin/ with the key of a player' "$(same -H "Accept: $WEB" -H "Cookie: __Host-mm=$G" $U/admin/)" "$n"
want '/admin/ with a wrong cookie' "$(same -H "Accept: $WEB" -H "Cookie: __Secure-mm-owner=short" $U/admin/)" "$n"
a=$(head_of -H "Cookie: __Host-mm=$G; __Secure-mm-owner=$G; moves_lang=ru" $U/admin/)
want '/admin/ with its cookie' "$(st "$a") $(h "$a" X-Was)" "200 \[__Secure-mm-owner=$G\] GET|"
want '/admin/ has the rules of the site' "$(h "$a" Content-Security-Policy)" "default-src 'self'; script-src 'self'*form-action 'self'|"
want 'the world is not told about the owner' "$(h "$(head_of -H "Cookie: __Secure-mm-owner=$G" $U/api/world/health)" X-Was)" '\[\] GET|'
want '/administrator is no page' "$(same -H "Accept: $WEB" $U/administrator)" "$n"
# whatever is sent, a stranger and somebody with a cookie that opens nothing hear what any wrong address says
head -c 3000 /dev/zero > /tmp/letter; head -c 1200000 /dev/zero > /tmp/parcel
for m in PUT DELETE PATCH OPTIONS POST TRACE; do want "$m /admin/ for a stranger" "$(same -X $m -H "Accept: $WEB" $U/admin/)" "$(same -X $m -H "Accept: $WEB" $U/nothing-here)"; done
for f in letter parcel; do for p in /admin/ /admin/phone /admin/enter /admin/in/$G; do want "a $f to $p" "$(same -H "Accept: $WEB" -H 'Expect:' -H "Cookie: __Secure-mm-owner=short" --data-binary @/tmp/$f $U$p)" "$(same -H "Accept: $WEB" -H 'Expect:' --data-binary @/tmp/$f $U/nothing-here)"; done; done
[ "$FAIL" = 0 ] || for p in /admin/ /nothing-here; do echo "-- $p"; curl -s -D - -o /dev/null -H 'Expect:' --data-binary @/tmp/parcel $U$p | cut -c1-90; done
for p in //admin/api/world/health //admin/ /admin//in/$G /admin/in/short /admin/stats.json '/admin/?x=1'; do want "$p is no page" "$(same --path-as-is -H "Accept: $WEB" -H "Cookie: __Secure-mm-owner=$G" $U$p)" "$n"; done
# only the form of the password brings its letter to the world (the made-up world says how long the letter was)
want 'the form of the password brings its letter' "$(h "$(head_of -H "Cookie: __Secure-mm-owner=$G" -d word=abc $U/admin/enter)" X-Letter)" '8|'
want 'the page itself brings none' "$(h "$(head_of -H "Cookie: __Secure-mm-owner=$G" -d word=abc $U/admin/)" X-Letter)" ''
# too many at once: some do not reach the world any more, and they hear the same words as well
curl -s -Z --parallel-max 40 -o /dev/null -w '%{http_code} %header{x-was}\n' -H "Cookie: __Secure-mm-owner=$G" "$U/admin/#[1-60]" > /tmp/many
want 'who asks too often is slowed down' "$(grep -c '^404 $' /tmp/many)" '[1-9]*'; want 'and hears no other number' "$(cut -d' ' -f1 /tmp/many | sort -u | tr '\n' ' ')" '200 404 '
curl -s -o /dev/null -I $U/admin/in/$G; curl -s -o /dev/null -X POST $U/admin/in/$G; curl -s -o /dev/null -d word=abc $U/admin/enter
want 'no link of the owner in a log' "$(cat /var/log/nginx/*.log | grep -c "admin/in\|admin/enter\|word=")" 0
# the page that measures: the only one that may talk to Google
a=$(head_of $U/measure.html); want '/measure.html' "$(st "$a") $(h "$a" X-Frame-Options)$(h "$a" X-Robots-Tag)$(h "$a" Referrer-Policy)" '200 SAMEORIGIN|noindex|no-referrer|'
want '/measure.html may ask Google' "$(h "$a" Content-Security-Policy)" '*googletagmanager.com*google-analytics.com*'
for p in / /en/ /world/ /admin/ /stat.js; do case "$(h "$(head_of $U$p)" Content-Security-Policy)" in *google*) want "$p may not" google none ;; esac; done
fi

if [ "$1" = 8 ]; then
# 8. the files of the page come from nginx's own store, and a new release is seen at once (doors.sh makes a world with one file, which says who made each answer)
F=$U/world/kept/a.js M=${MADE:-/made}/world/kept/a.js
a=$(head_of $F); b=$(head_of -H "Cookie: __Host-mm=ggggggggggggggggggg" "$F?x=1"); one=$(h "$a" X-Made)
want 'a file of the page' "$(st "$a") $(h "$a" Cache-Control)$(h "$a" X-Frame-Options)" '200 no-cache|DENY|'
want 'the second one does not go to the world' "$(h "$b" X-Made)" "$one"
a=$(head_of -H 'Accept-Encoding: gzip, deflate, br' $F); b=$(head_of -H 'Accept-Encoding: br, gzip;q=0.5' $F)
want 'packed and plain are kept apart' "$(h "$a" X-Heard)" '\[\] gzip *'
want 'every browser that reads packed files gets the same one' "$(h "$b" X-Made)" "$(h "$a" X-Made)"
want 'packed and refused' "$(h "$(head_of -H 'Accept-Encoding: gzip;q=0' $F)" X-Heard)" '\[\]  /*'
e=$(h "$(head_of $F)" ETag | tr -d '|'); want 'who has it hears nothing new' "$(st "$(head_of -H "If-None-Match: $e" $F)")" 304
want 'a dotted way ends at the same file' "$(curl -s --path-as-is $U/world/kept/../kept/a.js)" one
want 'a file that is not there is not kept' "$(st "$(head_of $U/world/kept/b.js)")" 404; echo here > "$(dirname "$M")/b.js"
want 'and is there as soon as it is, and nobody is named' "$(h "$(head_of -H "Cookie: __Host-mm=ggggggggggggggggggg" $U/world/kept/b.js)" X-Heard)" '\[\] *'
# a release: the world is away for six seconds (living/server/doors/files.js), then the file is another one
echo two > "$M"; sleep 6; want 'the new file after a release' "$(curl -s $F)" two
want 'an address of the page that is no file goes to the world as before' "$(h "$(head_of $U/world/)" X-Was)" '*GET|'
fi

echo "RESULT: $PASS passed, $FAIL failed"
[ "$FAIL" = 0 ]
