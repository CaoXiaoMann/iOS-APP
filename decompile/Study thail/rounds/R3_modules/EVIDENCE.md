# EVIDENCE.md — B3 路非学习模块证据（逐条摘自 decomp/A/decompiled.js）

格式：`行号: 原文`（原文为 hermes-dec 输出，未改写）。区块标题写明该段的结论。


---

## M1


### detectSearchMode：泰文正则 → thai，否则 chinese

```js
905156:             _fun29992: for(var _fun29992_ip = 0; ; ) switch(_fun29992_ip) {
905157: case 0:
905158:                 r2 = a0;
905159:                 r3 = _closure1_slot17;
905160:                 r1 = r3.test;
905161:                 r1 = r1.bind(r3)(r2);
905162:                 if(r1) { _fun29992_ip = 48; continue _fun29992 }
905163: case 23:
905164:                 r1 = _closure1_slot18;
905165:                 r0 = r1.test;
905166:                 r1 = r0.bind(r1)(r2);
905167:                 r0 = 'chinese';
905168:                 if(r1) { _fun29992_ip = 46; continue _fun29992 }
905169: case 44:
905170:                 return r0;
905171: case 46:
905172:                 return r0;
905173: case 48:
905174:                 r0 = 'thai';
905175:                 return r0;
905176:             }
905177:         };
905178:         var _closure1_slot20 = r0;
905179:         r1 = global;
905180:         r10 = r1.Object;
905181:         r9 = r10.defineProperty;
905182:         r7 = {};
905183:         r0 = true;
905184:         r7['value'] = r0;
905185:         r3 = '__esModule';
```

### 泰文/中文正则常量 slot17/slot18

```js
905268:         r3 = new Array(0);
905269:         var _closure1_slot16 = r3;
905270:         r3 = /[\u0E00-\u0E7F]/;
905271:         var _closure1_slot17 = r3;
905272:         r3 = /[\u4e00-\u9fff]/;
905273:         var _closure1_slot18 = r3;
```

### lookupDictionaryWord = POST /api/dictionary/lookup-v2（全函数）

```js
908644:                 r0 = _closure1_slot1;
908645:                 r3 = r0.apiClient;
908646:                 r2 = r3.post;
908647:                 r1 = '/api/dictionary/lookup-v2';
908648:                 r0 = a0;
908649:                 r0 = r2.bind(r3)(r1, r0);
908650:                 return r0;
908651:             };
908652:             r1['lookupDictionaryWord'] = r5;
908653:             r5 = function(a0, a1) { // Original name: saveDictionaryWord, environment: r2
```

### saveDictionaryWord / removeDictionaryWord

```js
908654:                 _fun30067: for(var _fun30067_ip = 0; ; ) switch(_fun30067_ip) {
908655: case 0:
908656:                     r5 = a0;
908657:                     r4 = a1;
908658:                     r0 = _closure1_slot1;
908659:                     r3 = r0.apiClient;
908660:                     r2 = r3.post;
908661:                     r1 = '/api/dictionary/save';
908662:                     if(r4) { _fun30067_ip = 40; continue _fun30067 }
908663: case 32:
908664:                     r0 = r2.bind(r3)(r1, r5);
908665:                     _fun30067_ip = 47; continue _fun30067;
908666: case 40:
908667:                     r0 = r2.bind(r3)(r1, r5, r4);
908668: case 47:
908669:                     return r0;
908670:                 }
908671:             };
908672:             r1['saveDictionaryWord'] = r5;
908673:             r5 = function(a0, a1) { // Original name: removeDictionaryWord, environment: r2
908674:                 r0 = _closure1_slot1;
908675:                 r3 = r0.apiClient;
908676:                 r2 = r3.delete;
908677:                 r1 = {};
908678:                 r0 = {};
908679:                 r4 = a0;
908680:                 r0['thai'] = r4;
908681:                 r1['body'] = r0;
908682:                 r5 = a1;
908683:                 r6 = r1;
908684:                 r0 = copyDataProperties(r6, r5);
908685:                 r0 = '/api/dictionary/save';
908686:                 r0 = r2.bind(r3)(r0, r1);
908687:                 return r0;
908688:             };
```

### useDictionaryStore 初始 state（含 preferences 默认值）

```js
905737:             r0 = {'searchQuery': '', 'searchMode': 'thai', 'isLoading': false, 'error': null, 'lookupResult': null, 'nearSuggestions': null, 'lookupOutcome': null, 'missedWord': '', 'isAiResult': false, 'savable': false, 'reverseLookupResult': null, 'isPro': false, 'translateLimitExceeded': false, 'translateUsage': null, 'aiLockedMessage': null, 'lookupLimitExceeded': false, 'translatedParts': null, 'isTranslatingParts': false, 'isAnalyzing': false, 'isStreaming': false, 'analysisResult': null, 'analysisError': null, 'analysisUsage': null, 'isSaving': false, 'isSaved': false, 'preferences': null, 'userPersonalNote': null};
905738:             r2 = _closure1_slot16;
905739:             r0['nearSuggestions'] = r2;
905740:             r2 = {};
905741:             r0['translatedParts'] = r2;
905742:             r2 = {'autoAddToWordbook': false, 'autoAnalyze': false};
905743:             r0['preferences'] = r2;
905744:             r2 = function(a0) { // Original name: setSearchQuery, environment: r1
905745:                 r4 = a0;
905746:                 r1 = _closure1_slot20;
```

### reset() 的 state 字面量

```js
907209:                 r1 = {'searchQuery': '', 'searchMode': 'thai', 'isLoading': false, 'error': null, 'lookupResult': null, 'nearSuggestions': null, 'lookupOutcome': null, 'missedWord': '', 'isAiResult': false, 'reverseLookupResult': null, 'translateLimitExceeded': false, 'translateUsage': null, 'aiLockedMessage': null, 'lookupLimitExceeded': false, 'translatedParts': null, 'isTranslatingParts': false, 'isAnalyzing': false, 'isStreaming': false, 'analysisResult': null, 'analysisError': null, 'analysisUsage': null, 'isSaving': false, 'isSaved': false, 'preferences': null, 'userPersonalNote': null};
907210:                 r0 = _closure1_slot16;
907211:                 r1['nearSuggestions'] = r0;
```

### setSearchQuery：同时写 searchMode

```js
905745:                 r4 = a0;
905746:                 r1 = _closure1_slot20;
905747:                 r0 = undefined;
905748:                 r3 = r1.bind(r0)(r4);
905749:                 r2 = _closure2_slot0;
905750:                 r1 = {};
905751:                 r1['searchQuery'] = r4;
905752:                 r1['searchMode'] = r3;
905753:                 r1 = r2.bind(r0)(r1);
905754:                 return r0;
```

### smartSearch：thai→lookup，否则 reverseLookup

```js
905783:                             r7 = _closure1_slot16;
905784:                             r3['nearSuggestions'] = r7;
905785:                             r7 = {};
905786:                             r3['translatedParts'] = r7;
905787:                             r3 = r6.bind(r2)(r3);
905788:                             r3 = 'thai';
905789:                             if(!(r5 !== r3)) { _fun30007_ip = 133; continue _fun30007 }
905790: case 101:
905791:                             r3 = _closure2_slot1;
905792:                             r5 = r3.bind(r2)();
905793:                             r3 = r5.reverseLookup;
905794:                             r3 = r3.bind(r5)(r4);
```

### lookup 调用 lookup-v2 的实参（word + aiFallback）

```js
905366:                             r21 = r19.bind(r1)(r4);
905367: case 285:
905368:                             r4 = _closure1_slot4;
905369:                             r19 = r4.lookupDictionaryWord;
905370:                             r4 = {};
905371:                             r4['word'] = r21;
905372:                             r21 = r3;
905373:                             if(r21) { _fun29997_ip = 311; continue _fun29997 }
905374: case 307:
905375:                             r21 = {};
905376:                             _fun29997_ip = 321; continue _fun29997;
905377: case 311:
905378:                             r22 = {};
905379:                             r22['aiFallback'] = r23;
```

### outcome=suggestions / not_found 分支

```js
905394:                             r14 = r4.isPro;
905395:                             r21 = r4.outcome;
905396:                             r19 = 'suggestions';
905397:                             if(!(r21 !== r19)) { _fun29997_ip = 1061; continue _fun29997 }
905398: case 375:
905399:                             r19 = r18;
905400:                             r21 = r19.outcome;
905401:                             r19 = 'not_found';
905402:                             if(!(r21 !== r19)) { _fun29997_ip = 1011; continue _fun29997 }
905403: case 395:
905404:                             r19 = r18;
905405:                             r24 = r19.data;
905406:                             r19 = _closure1_slot12;
905407:                             r23 = r19.studyLogger;
```

### lookupResult 归一化（syllables/wordParts/globalWordId/isSaved）

```js
905479:                             r23 = r18;
905480:                             r24 = r23.globalWordId;
905481:                             r20 = 'globalWordId';
905482:                             r19[20] = r24;
905483:                             r21['lookupResult'] = r19;
905484:                             r19 = _closure1_slot16;
905485:                             r21['nearSuggestions'] = r19;
905486:                             r20 = 'entry';
905487:                             r21['lookupOutcome'] = r20;
905488:                             r21['missedWord'] = r12;
905489:                             r12 = global;
905490:                             r24 = r12.Boolean;
905491:                             r19 = r23.isAiResult;
905492:                             r19 = r24.bind(r1)(r19);
905493:                             r21['isAiResult'] = r19;
905494:                             r19 = r23.savable;
905495:                             r21['savable'] = r19;
905496:                             r19 = r14;
905497:                             r21['isPro'] = r19;
905498:                             r23 = r23.translateLimitExceeded;
905499:                             r19 = r23;
905500:                             if(!(r23 == r8)) { _fun29997_ip = 732; continue _fun29997 }
```

### DICTIONARY_LOOKUP_LIMIT_REACHED → lookupLimitExceeded

```js
905686:                             r9 = _closure1_slot3;
905687:                             r9 = r9.ApiError;
905688:                             r9 = r10 instanceof r9;
905689:                             r6 = r9;
905690:                             if(!r9) { _fun29997_ip = 1331; continue _fun29997 }
905691: case 1303:
905692:                             r7 = r7.problem;
905693:                             r9 = r7 == r8;
```

### reverse-lookup 请求体 {word, locale, aiFallback}

```js
905927:                             r14 = r8.apiClient;
905928:                             r12 = r14.post;
905929:                             r8 = {};
905930:                             r8['word'] = r15;
905931:                             r15 = _closure1_slot10;
905932:                             r15 = r15.getLocale;
905933:                             r15 = r15.bind(r1)();
905934:                             r8['locale'] = r15;
905935:                             r8['aiFallback'] = r7;
905936:                             r7 = '/api/dictionary/reverse-lookup';
905937:                             r7 = r12.bind(r14)(r7, r8);
905938:                             SaveGenerator(address=266);
```

### analysis-stream：headers X-Locale + body

```js
906207:                             r10 = {};
906208:                             r7 = 'POST';
906209:                             r10['method'] = r7;
906210:                             r7 = {};
906211:                             r16 = 'application/json';
906212:                             r7['Content-Type'] = r16;
906213:                             r32 = r15;
906214:                             r7['X-Locale'] = r32;
906215:                             r10['headers'] = r7;
906216:                             r16 = global;
906217:                             r31 = r16.JSON;
906218:                             r30 = r31.stringify;
906219:                             r7 = {};
906220:                             r33 = r9;
906221:                             r7['word'] = r33;
906222:                             r7['locale'] = r32;
906223:                             r32 = r14;
906224:                             r7['note'] = r32;
906225:                             r32 = r13;
906226:                             r7['senses'] = r32;
906227:                             r32 = r6;
906228:                             r7['metadata'] = r32;
906229:                             r7 = r30.bind(r31)(r7);
906230:                             r10['body'] = r7;
906231:                             r7 = '/api/dictionary/analysis-stream';
906232:                             r7 = r28.bind(r1)(r7, r10);
906233:                             SaveGenerator(address=474);
906234: case 472:
```

### dictionary usage 端点

```js
908533:                     r1 = r2.get;
908534:                     r0 = '/api/dictionary/usage';
908535:                     if(!r5) { _fun30069_ip = 50; continue _fun30069 }
908536: case 28:
908537:                     r3 = global;
908538:                     r3 = r3.HermesInternal;
908539:                     r4 = r3.concat;
908540:                     r3 = '/api/dictionary/usage?feature=';
908541:                     r0 = r4.bind(r3)(r5);
908542: case 50:
908543:                     r0 = r1.bind(r2)(r0);
908544:                     return r0;
```

### suggest?q= 端点

```js
1783787:                         r4 = '/api/dictionary/suggest?q=';
1783788:                         r3 = '&limit=10&locale=';
1783789:                         r4 = r5.bind(r4)(r6, r3, r7);
1783790:                         r2 = _closure1_slot10;
1783791:                         r3 = r2.apiClient;
1783792:                         r2 = r3.get;
1783793:                         r4 = r2.bind(r3)(r4);
1783794:                         r3 = r4.then;
```

### translate-text / translate-explain 端点

```js
1786423:                             r2 = '/api/dictionary/translate-text';
1786424:                             r2 = r10.bind(r11)(r2, r9);
1786425:                             SaveGenerator(address=272);
1786426: case 270:
```

```js
1786738:                             r7 = '/api/dictionary/translate-explain';
1786739:                             r7 = r22.bind(r1)(r7, r8);
1786740:                             SaveGenerator(address=319);
1786741: case 317:
```

### buildDictionarySaveRequest

```js
934751:         r0 = function(a0) { // Original name: buildDictionarySaveRequest, environment: r0
934752:             _fun30916: for(var _fun30916_ip = 0; ; ) switch(_fun30916_ip) {
934753: case 0:
934754:                 r2 = a0;
934755:                 r0 = r2.globalWordId;
934756:                 if(r0) { _fun30916_ip = 32; continue _fun30916 }
934757: case 12:
934758:                 r0 = {};
934759:                 r1 = r2.thai;
934760:                 r0['thai'] = r1;
934761:                 r1 = true;
934762:                 r0['aiResult'] = r1;
```

---

## M2


### _subscribeWordList → POST /api/word-lists/public {listId}

```js
1443031:                             r1 = _closure1_slot1;
1443032:                             r4 = r1.apiClient;
1443033:                             r3 = r4.post;
1443034:                             r2 = {};
1443035:                             r1 = a0;
1443036:                             r2['listId'] = r1;
1443037:                             r1 = '/api/word-lists/public';
1443038:                             r1 = r3.bind(r4)(r1, r2);
1443039:                             SaveGenerator(address=52);
1443040: case 50:
1443041:                             return r1;
1443042: case 52:
1443043:                             ResumeGenerator(result_out_reg=1, return_bool_out_reg=2);
1443044:                             if(r2) { _fun57443_ip = 63; continue _fun57443 }
```

### _unsubscribeWordList → DELETE /api/subscriptions?wordListId= + clearIfCurrent

```js
1443081:                             r5 = r1.apiClient;
1443082:                             r3 = r5.delete;
1443083:                             r1 = global;
1443084:                             r1 = r1.HermesInternal;
1443085:                             r6 = r1.concat;
1443086:                             r1 = '/api/subscriptions?wordListId=';
1443087:                             r1 = r6.bind(r1)(r4);
1443088:                             r1 = r3.bind(r5)(r1);
1443089:                             SaveGenerator(address=61);
1443090: case 59:
1443091:                             return r1;
1443092: case 61:
1443093:                             ResumeGenerator(result_out_reg=1, return_bool_out_reg=3);
1443094:                             if(r3) { _fun57447_ip = 103; continue _fun57447 }
1443095: case 67:
1443096:                             r2 = _closure1_slot2;
1443097:                             r3 = r2.useCurrentWordListStore;
1443098:                             r2 = r3.getState;
1443099:                             r3 = r2.bind(r3)();
1443100:                             r2 = r3.clearIfCurrent;
```

### _setCurrentWordList → PUT /api/study/current-word-list {wordListId} + setCurrentId

```js
1443137:                             r6 = r1.apiClient;
1443138:                             r5 = r6.put;
1443139:                             r3 = {};
1443140:                             r3['wordListId'] = r4;
1443141:                             r1 = '/api/study/current-word-list';
1443142:                             r1 = r5.bind(r6)(r1, r3);
1443143:                             SaveGenerator(address=52);
1443144: case 50:
1443145:                             return r1;
1443146: case 52:
1443147:                             ResumeGenerator(result_out_reg=1, return_bool_out_reg=3);
1443148:                             if(r3) { _fun57451_ip = 94; continue _fun57451 }
1443149: case 58:
1443150:                             r2 = _closure1_slot2;
1443151:                             r3 = r2.useCurrentWordListStore;
1443152:                             r2 = r3.getState;
1443153:                             r3 = r2.bind(r3)();
1443154:                             r2 = r3.setCurrentId;
1443155:                             r2 = r2.bind(r3)(r4);
1443156:                             r2 = undefined;
1443157:                             return r2;
1443158: case 94:
```

### fetchMyWordLists / fetchWordListDetail / createWordList / updateWordList

```js
1443185:                 r0 = _closure1_slot1;
1443186:                 r2 = r0.apiClient;
1443187:                 r1 = r2.get;
1443188:                 r0 = '/api/word-lists';
1443189:                 r0 = r1.bind(r2)(r0);
1443190:                 return r0;
1443191:             };
1443192:             r1['fetchMyWordLists'] = r0;
1443193:             r0 = function(a0) { // Original name: fetchWordListDetail, environment: r2
1443194:                 r0 = _closure1_slot1;
1443195:                 r2 = r0.apiClient;
1443196:                 r1 = r2.get;
1443197:                 r0 = global;
1443198:                 r0 = r0.HermesInternal;
1443199:                 r4 = r0.concat;
1443200:                 r3 = '/api/word-lists/';
1443201:                 r0 = a0;
1443202:                 r0 = r4.bind(r3)(r0);
1443203:                 r0 = r1.bind(r2)(r0);
1443204:                 return r0;
1443205:             };
1443206:             r1['fetchWordListDetail'] = r0;
1443207:             r0 = function(a0, a1) { // Original name: createWordList, environment: r2
1443208:                 _fun57438: for(var _fun57438_ip = 0; ; ) switch(_fun57438_ip) {
1443209: case 0:
1443210:                     r5 = a0;
1443211:                     r4 = a1;
1443212:                     r0 = _closure1_slot1;
1443213:                     r3 = r0.apiClient;
1443214:                     r2 = r3.post;
1443215:                     r1 = '/api/word-lists';
1443216:                     if(r4) { _fun57438_ip = 42; continue _fun57438 }
1443217: case 34:
1443218:                     r0 = r2.bind(r3)(r1, r5);
1443219:                     _fun57438_ip = 49; continue _fun57438;
1443220: case 42:
1443221:                     r0 = r2.bind(r3)(r1, r5, r4);
1443222: case 49:
1443223:                     return r0;
1443224:                 }
1443225:             };
1443226:             r1['createWordList'] = r0;
1443227:             r0 = function(a0, a1) { // Original name: updateWordList, environment: r2
1443228:                 r0 = _closure1_slot1;
1443229:                 r3 = r0.apiClient;
1443230:                 r2 = r3.put;
1443231:                 r0 = global;
1443232:                 r0 = r0.HermesInternal;
1443233:                 r4 = r0.concat;
1443234:                 r1 = '/api/word-lists/';
1443235:                 r0 = a0;
1443236:                 r1 = r4.bind(r1)(r0);
1443237:                 r0 = a1;
1443238:                 r0 = r2.bind(r3)(r1, r0);
1443239:                 return r0;
1443240:             };
1443241:             r1['updateWordList'] = r0;
1443242:             r0 = function(a0) { // Original name: subscribeWordList, environment: r2
1443243:                 r0 = undefined;
1443244:                 r3 = _closure1_slot3;
```

### fetchWordLists(/api/study/word-lists) 读 currentId

```js
935061:                         r5 = r1.apiClient;
935062:                         r4 = r5.get;
935063:                         r1 = '/api/study/word-lists';
935064:                         r5 = r4.bind(r5)(r1);
935065:                         r4 = r5.then;
935066:                         r1 = function(a0) { // Environment: r2
935067:                             _fun30929: for(var _fun30929_ip = 0; ; ) switch(_fun30929_ip) {
935068: case 0:
935069:                                 r0 = a0;
935070:                                 r2 = _closure3_slot0;
935071:                                 r1 = _closure1_slot4;
935072:                                 if(!(r2 === r1)) { _fun30929_ip = 48; continue _fun30929 }
935073: case 21:
935074:                                 r3 = _closure2_slot0;
935075:                                 r2 = {};
935076:                                 r1 = r0.currentId;
935077:                                 r2['currentId'] = r1;
935078:                                 r1 = undefined;
935079:                                 r1 = r3.bind(r1)(r2);
935080: case 48:
935081:                                 return r0;
935082:                             }
935083:                         };
935084:                         r5 = r4.bind(r5)(r1);
935085:                         r4 = r5.finally;
935086:                         r1 = function() { // Environment: r2
935087:                             _fun30930: for(var _fun30930_ip = 0; ; ) switch(_fun30930_ip) {
935088: case 0:
935089:                                 r3 = _closure1_slot3;
935090:                                 r1 = null;
```

### currentWordListPath / withCurrentWordList

```js
934929:                 _fun30918: for(var _fun30918_ip = 0; ; ) switch(_fun30918_ip) {
934930: case 0:
934931:                     r5 = a0;
934932:                     r4 = a2;
934933:                     r1 = global;
934934:                     r3 = r1.URLSearchParams;
934935:                     r0 = r3.prototype;
934936:                     r2 = Object.create(r0, {constructor: {value: r3}});
934937:                     r8 = a1;
934938:                     r9 = r2;
934939:                     r0 = new r9[r3](r8, r7);
934940:                     r2 = r0 instanceof Object ? r0 : r2;
934941:                     if(!r4) { _fun30918_ip = 64; continue _fun30918 }
934942: case 40:
934943:                     r3 = r2.set;
934944:                     r0 = _closure1_slot2;
934945:                     r0 = r0.CURRENT_WORD_LIST_PARAM;
934946:                     r0 = r3.bind(r2)(r0, r4);
934947: case 64:
934948:                     r0 = r2.toString;
934949:                     r4 = r0.bind(r2)();
934950:                     r0 = r5;
934951:                     if(!r4) { _fun30918_ip = 105; continue _fun30918 }
934952: case 79:
934953:                     r1 = r1.HermesInternal;
934954:                     r3 = r1.concat;
934955:                     r2 = '';
934956:                     r1 = '?';
934957:                     r0 = r3.bind(r2)(r5, r1, r4);
934958: case 105:
934959:                     return r0;
934960:                 }
934961:             };
934962:             r1['currentWordListPath'] = r3;
934963:             r1['isCurrentWordListNotSubscribed'] = r0;
934964:             r0 = function(a0) { // Original name: withCurrentWordList, environment: r2
934965:                 r0 = undefined;
934966:                 r3 = _closure1_slot7;
934967:                 r2 = r3.apply;
934968:                 r0 = arguments;
```

### useWordListsStore setCurrentId / clearIfCurrent

```js
935015:                     r0 = _closure1_slot4;
935016:                     r0 = r0 + 1;
935017:                     _closure1_slot4 = r0;
935018:                     r2 = _closure2_slot0;
935019:                     r1 = {};
935020:                     r0 = a0;
935021:                     r1['currentId'] = r0;
935022:                     r0 = undefined;
935023:                     r1 = r2.bind(r0)(r1);
935024:                     return r0;
935025:                 };
935026:                 r0['setCurrentId'] = r2;
935027:                 r2 = function(a0) { // Original name: clearIfCurrent, environment: r1
935028:                     _fun30927: for(var _fun30927_ip = 0; ; ) switch(_fun30927_ip) {
935029: case 0:
935030:                         r2 = _closure2_slot1;
935031:                         r0 = undefined;
935032:                         r2 = r2.bind(r0)();
935033:                         r3 = r2.currentId;
935034:                         r2 = a0;
```

### public 词书列表端点

```js
1790840:                     r0 = r1.bind(r2)(r0);
1790841:                     return r0;
```

### public 列表 query 拼装

```js
1793171:                         if(!r3) { _fun67837_ip = 84; continue _fun67837 }
1793172: case 65:
1793173:                         r4 = r2.set;
1793174:                         r3 = _closure2_slot8;
1793175:                         r1 = 'search';
1793176:                         r1 = r4.bind(r2)(r1, r3);
1793177: case 84:
1793178:                         r1 = r2.toString;
1793179:                         r2 = r1.bind(r2)();
1793180:                         r0 = r0.HermesInternal;
1793181:                         r1 = r0.concat;
1793182:                         r0 = '/api/word-lists/public?';
1793183:                         r0 = r1.bind(r0)(r2);
1793184:                         return r0;
1793185:                     }
1793186:                 };
1793187:                 r0 = r4.bind(r3)(r0, r1);
1793188:                 var _closure2_slot9 = r0;
1793189:                 r1 = _closure1_slot11;
1793190:                 r4 = r1.useApi;
1793191:                 r1 = new Array(1);
1793192:                 r1[0] = r0;
1793193:                 r0 = function() { // Environment: r19
1793194:                     r0 = _closure1_slot10;
1793195:                     r2 = r0.apiClient;
```

### search 端点 + toHansQuery

```js
1793869:                         r7 = r3.bind(r4)();
1793870:                         r3 = 'zh-Hant';
1793871:                         if(!(r7 !== r3)) { _fun67849_ip = 59; continue _fun67849 }
1793872: case 50:
1793873:                         r3 = _closure2_slot0;
1793874:                         _fun67849_ip = 81; continue _fun67849;
1793875: case 59:
1793876:                         r6 = _closure1_slot22;
1793877:                         r7 = r6.toHansQuery;
1793878:                         r6 = _closure2_slot0;
1793879:                         r3 = r7.bind(r4)(r6);
1793880: case 81:
1793881:                         r4 = r5.bind(r4)(r3);
1793882:                         r0 = r0.HermesInternal;
1793883:                         r3 = r0.concat;
1793884:                         r0 = '/api/word-lists/search?search=';
1793885:                         r0 = r3.bind(r0)(r4);
1793886:                         r0 = r1.bind(r2)(r0);
1793887:                         return r0;
1793888:                     }
```

### 词书详情：DELETE /api/word-lists/{id}

```js
2107646:                             r3 = r3.HermesInternal;
2107647:                             r10 = r3.concat;
2107648:                             r3 = '/api/word-lists/';
2107649:                             r3 = r10.bind(r3)(r11);
2107650:                             r3 = r8.bind(r9)(r3);
2107651:                             SaveGenerator(address=85);
2107652: case 83:
2107653:                             return r3;
2107654: case 85:
2107655:                             ResumeGenerator(result_out_reg=3, return_bool_out_reg=8);
2107656:                             if(r8) { _fun75342_ip = 126; continue _fun75342 }
2107657: case 91:
```

### 移除词条：DELETE /api/word-lists/{id}/entries/{entryId}

```js
2108536:                                         r2 = global;
2108537:                                         r2 = r2.HermesInternal;
2108538:                                         r12 = r2.concat;
2108539:                                         r11 = '/api/word-lists/';
2108540:                                         r2 = '/entries/';
2108541:                                         r2 = r12.bind(r11)(r14, r2, r13);
2108542:                                         r2 = r7.bind(r10)(r2);
2108543:                                         SaveGenerator(address=102);
2108544: case 100:
2108545:                                         return r2;
2108546: case 102:
2108547:                                         ResumeGenerator(result_out_reg=2, return_bool_out_reg=7);
2108548:                                         if(r7) { _fun75363_ip = 350; continue _fun75363 }
2108549: case 111:
```

### 导入：POST /api/word-lists/{id}/import + preview:false

```js
2118289:                             r8 = r9.post;
2118290:                             r12 = r3;
2118291:                             r3 = global;
2118292:                             r3 = r3.HermesInternal;
2118293:                             r11 = r3.concat;
2118294:                             r6 = '/api/word-lists/';
2118295:                             r3 = '/import';
2118296:                             r6 = r11.bind(r6)(r12, r3);
2118297:                             r3 = {};
2118298:                             r14 = r10;
2118299:                             r15 = r3;
2118300:                             r10 = copyDataProperties(r15, r14);
2118301:                             r11 = false;
2118302:                             r10 = 'preview';
2118303:                             r3[10] = r11;
2118304:                             r10 = r1;
2118305:                             r1 = 'locale';
2118306:                             r3[1] = r10;
2118307:                             r1 = {};
2118308:                             r10 = _closure1_slot2;
2118309:                             r1['timeoutMs'] = r10;
2118310:                             r10 = true;
2118311:                             r1['suppressPaymentRequired'] = r10;
2118312:                             r1 = r8.bind(r9)(r6, r3, r1);
2118313:                             SaveGenerator(address=140);
2118314: case 138:
2118315:                             return r1;
2118316: case 140:
2118317:                             ResumeGenerator(result_out_reg=1, return_bool_out_reg=3);
2118318:                             if(r3) { _fun75559_ip = 235; continue _fun75559 }
2118319: case 146:
2118320:                             r4 = r1;
2118321:                             r3 = r1.success;
2118322:                             if(r3) { _fun75559_ip = 213; continue _fun75559 }
2118323: case 157:
2118324:                             r3 = {'kind': 'failed', 'status': 200};
2118325:                             r9 = _closure1_slot3;
2118326:                             r6 = r4;
2118327:                             r8 = r6.error;
2118328:                             r8 = r9.bind(r5)(r8);
```

### dictionary word-lists 常量

```js
1780174:         var _closure1_slot18 = r1;
1780175:         return r0;
1780176:     };
```

---

## M3


### _fetchCourseV3Bootstrap → GET /api/course/v3/progress

```js
1760112:                         _fun67112: for(var _fun67112_ip = 0; ; ) switch(_fun67112_ip) {
1760113: case 0:
1760114:                             StartGenerator();
1760115:                             ResumeGenerator(result_out_reg=0, return_bool_out_reg=1);
1760116:                             if(r1) { _fun67112_ip = 63; continue _fun67112 }
1760117: case 7:
1760118:                             r3 = _closure1_slot7;
1760119:                             r1 = _closure1_slot2;
1760120:                             r4 = r1.apiClient;
1760121:                             r2 = r4.get;
1760122:                             r1 = '/api/course/v3/progress';
1760123:                             r1 = r2.bind(r4)(r1);
1760124:                             SaveGenerator(address=44);
1760125: case 42:
1760126:                             return r1;
1760127: case 44:
```

### bootstrap 归一化 {revision, access, progress, nextUnitId, devRevision}

```js
1760341: case 235:
1760342:                             return r2;
1760343: case 237:
1760344:                             ResumeGenerator(result_out_reg=2, return_bool_out_reg=14);
1760345:                             if(r14) { _fun67119_ip = 774; continue _fun67119 }
1760346: case 246:
1760347:                             r4 = r2;
1760348:                             r14 = {};
1760349:                             r14['revision'] = r16;
1760350:                             r16 = r15.access;
1760351:                             r14['access'] = r16;
1760352:                             r16 = r5;
1760353:                             r17 = r16.progress;
1760354:                             r16 = r3;
1760355:                             r16 = r17[r16];
1760356:                             r14['progress'] = r16;
1760357:                             r16 = r15.nextUnitId;
1760358:                             r14['nextUnitId'] = r16;
1760359:                             r15 = r15.devRevision;
1760360:                             r14['devRevision'] = r15;
```

### 单元内容：GET /api/course/v3/units/{id}/content

```js
1760393:                                             r5 = r6.get;
1760394:                                             r1 = global;
1760395:                                             r8 = r1.encodeURIComponent;
1760396:                                             r7 = _closure4_slot0;
1760397:                                             r3 = undefined;
1760398:                                             r9 = r8.bind(r3)(r7);
1760399:                                             r1 = r1.HermesInternal;
1760400:                                             r8 = r1.concat;
1760401:                                             r7 = '/api/course/v3/units/';
1760402:                                             r1 = '/content';
1760403:                                             r1 = r8.bind(r7)(r9, r1);
1760404:                                             r1 = r5.bind(r6)(r1);
1760405:                                             SaveGenerator(address=89);
1760406: case 87:
1760407:                                             return r1;
1760408: case 89:
```

### _saveCourseV3Progress → POST /api/course/v3/progress

```js
1760674:                             ResumeGenerator(result_out_reg=0, return_bool_out_reg=1);
1760675:                             if(r1) { _fun67131_ip = 250; continue _fun67131 }
1760676: case 10:
1760677:                             r1 = _closure1_slot2;
1760678:                             r5 = r1.apiClient;
1760679:                             r4 = r5.post;
1760680:                             r3 = '/api/course/v3/progress';
1760681:                             r1 = a0;
1760682:                             r1 = r4.bind(r5)(r3, r1);
1760683:                             SaveGenerator(address=48);
```

### 进度响应字段校验 success/passed/score/isUnitComplete/unitJustCompleted/xpAwarded

```js
1760682:                             r1 = r4.bind(r5)(r3, r1);
1760683:                             SaveGenerator(address=48);
1760684: case 46:
1760685:                             return r1;
1760686: case 48:
1760687:                             ResumeGenerator(result_out_reg=1, return_bool_out_reg=3);
1760688:                             if(r3) { _fun67131_ip = 247; continue _fun67131 }
1760689: case 57:
1760690:                             r3 = _closure1_slot6;
1760691:                             r4 = undefined;
1760692:                             r3 = r3.bind(r4)(r1);
1760693:                             if(!r3) { _fun67131_ip = 211; continue _fun67131 }
1760694: case 74:
1760695:                             r5 = r1.success;
1760696:                             r3 = true;
1760697:                             if(!(r5 === r3)) { _fun67131_ip = 211; continue _fun67131 }
1760698: case 88:
1760699:                             r3 = r1.passed;
1760700:                             r3 = typeof r3;
1760701:                             r5 = 'boolean';
1760702:                             if(!(r3 === r5)) { _fun67131_ip = 211; continue _fun67131 }
1760703: case 105:
```

### accessError / courseV3AccessErrorCode

```js
1760191: case 82:
1760192:                     return r0;
1760193:                 }
1760194:             };
1760195:             var _closure1_slot11 = r5;
1760196:             r5 = function(a0) { // Original name: accessError, environment: r2
1760197:                 _fun67115: for(var _fun67115_ip = 0; ; ) switch(_fun67115_ip) {
1760198: case 0:
1760199:                     r4 = a0;
1760200:                     r5 = null;
1760201:                     r0 = r4 == r5;
1760202:                     r1 = undefined;
1760203:                     r6 = undefined;
1760204:                     if(r0) { _fun67115_ip = 22; continue _fun67115 }
1760205: case 16:
1760206:                     r6 = r4.reason;
1760207: case 22:
1760208:                     if(!(r6 == r5)) { _fun67115_ip = 30; continue _fun67115 }
1760209: case 26:
1760210:                     r6 = 'not_found';
```

### _openCourseV3Unit：canAccess → contentRevision → readCourseV3Unit

```js
1760245: case 141:
1760246:                     r1 = r4.requiredUnitId;
1760247: case 147:
1760248:                     r0['requiredUnitId'] = r1;
1760249:                     r1 = r2.prototype;
1760250:                     r1 = Object.create(r1, {constructor: {value: r2}});
1760251:                     r12 = r1;
1760252:                     r11 = r3;
1760253:                     r10 = r0;
1760254:                     r0 = new r12[r2](r11, r10, r9);
1760255:                     r0 = r0 instanceof Object ? r0 : r1;
1760256:                     return r0;
1760257:                 }
1760258:             };
1760259:             var _closure1_slot12 = r5;
1760260:             r5 = function() { // Original name: _openCourseV3Unit, environment: r2
1760261:                 r4 = undefined;
1760262:                 r0 = undefined;
1760263:                 r2 = _closure1_slot0;
1760264:                 r3 = r2.default;
1760265:                 r2 = function* (a0, a1) { // Environment: r2
1760266:                     r0 = function* (a0, a1) { // Original name: ?anon_0_, environment: r0
1760267:                         _fun67119: for(var _fun67119_ip = 0; ; ) switch(_fun67119_ip) {
1760268: case 0:
1760269:                             StartGenerator();
1760270:                             r1 = a0;
1760271:                             r17 = a1;
1760272:                             ResumeGenerator(result_out_reg=0, return_bool_out_reg=2);
1760273:                             if(r2) { _fun67119_ip = 780; continue _fun67119 }
1760274: case 18:
```

### 课程单元文件缓存 Directory(document, "course-v3")

```js
1761527:             r3 = r5[r3];
1761528:             r3 = r4.bind(r0)(r3);
1761529:             var _closure1_slot2 = r3;
1761530:             r5 = r1.Directory;
1761531:             r1 = r1.Paths;
1761532:             r10 = r1.document;
1761533:             r1 = r5.prototype;
1761534:             r3 = Object.create(r1, {constructor: {value: r5}});
1761535:             r9 = 'course-v3';
1761536:             r11 = r3;
1761537:             r1 = new r11[r5](r10, r9, r8);
1761538:             r1 = r1 instanceof Object ? r1 : r3;
1761539:             var _closure1_slot3 = r1;
1761540:             return r0;
```

### talk-time 端点 + 60s timeout + zod

```js
1856560:                                         SaveGenerator(address=59);
1856561: case 57:
1856562:                                         return r1;
1856563: case 59:
1856564:                                         ResumeGenerator(result_out_reg=1, return_bool_out_reg=3);
1856565:                                         if(r3) { _fun69339_ip = 88; continue _fun69339 }
1856566: case 65:
1856567:                                         r2 = _closure1_slot10;
1856568:                                         r3 = r2.CourseV3TalkTimeOutputSchema;
1856569:                                         r2 = r3.parse;
1856570:                                         r2 = r2.bind(r3)(r1);
1856571:                                         return r2;
1856572: case 88:
1856573:                                         return r1;
```

### 课程口语评测 /api/course/evaluate 请求体 + 响应映射

```js
1966809:                                 r7 = r1.audioData;
1966810:                                 r6 = r1.format;
1966811:                                 r2 = r1.referenceText;
1966812:                                 r3 = _closure1_slot1;
1966813:                                 r5 = r3.apiClient;
1966814:                                 r4 = r5.post;
1966815:                                 r3 = {};
1966816:                                 r3['audioData'] = r7;
1966817:                                 r3['audioFormat'] = r6;
1966818:                                 r3['targetText'] = r2;
1966819:                                 r2 = _closure2_slot0;
1966820:                                 r3['locale'] = r2;
1966821:                                 r2 = 'pronunciation';
1966822:                                 r3['evaluationMode'] = r2;
1966823:                                 r2 = {};
1966824:                                 r1 = _closure1_slot1;
1966825:                                 r1 = r1.SPEECH_EVALUATE_TIMEOUT_MS;
1966826:                                 r2['timeoutMs'] = r1;
1966827:                                 r1 = '/api/course/evaluate';
1966828:                                 r1 = r4.bind(r5)(r1, r3, r2);
1966829:                                 SaveGenerator(address=120);
1966830: case 118:
1966831:                                 return r1;
1966832: case 120:
```

```js
1966846:                                 r3 = r1.recognizedText;
1966847:                                 r2['recognizedText'] = r3;
1966848:                                 r3 = r1.pronunciationTip;
1966849:                                 r2['feedback'] = r3;
1966850:                                 return r2;
1966851: case 183:
1966852:                                 return r1;
1966853: case 186:
1966854:                                 return r0;
1966855:                             }
1966856:                         };
1966857:                         return r0;
1966858:                     };
1966859:                     r1 = r3.bind(r2)(r1);
1966860:                     var _closure3_slot0 = r1;
1966861:                     r0 = function(a0) { // Environment: r0
1966862:                         r0 = undefined;
1966863:                         r3 = _closure3_slot0;
1966864:                         r2 = r3.apply;
1966865:                         r0 = arguments;
1966866:                         r1 = r0;
1966867:                         r0 = this;
```

### /api/ai/explain 端点

```js
1966919:                                 r1 = '/api/ai/explain';
1966920:                                 r1 = r4.bind(r5)(r1, r3, r2);
1966921:                                 SaveGenerator(address=130);
1966922: case 128:
1966923:                                 return r1;
1966924: case 130:
```

### CardRenderer 注册表（25 种卡片）

```js
1865397:             r1['vocab'] = r25;
1865398:             r24 = r24.ConsonantCard;
1865399:             r1['consonant'] = r24;
1865400:             r23 = r23.VowelCard;
1865401:             r1['vowel'] = r23;
1865402:             r22 = r22.VowelPositionCard;
1865403:             r1['vowel_position'] = r22;
1865404:             r21 = r21.ToneCardV3;
1865405:             r1['tone'] = r21;
1865406:             r20 = r20.PhraseCard;
1865407:             r1['phrase'] = r20;
1865408:             r19 = r19.GrammarCard;
1865409:             r1['grammar'] = r19;
1865410:             r18 = r18.TheoryCard;
1865411:             r1['theory'] = r18;
1865412:             r17 = r17.QuestionCardV3;
1865413:             r1['question'] = r17;
1865414:             r16 = r16.SentenceCardV3;
1865415:             r1['sentence'] = r16;
1865416:             r15 = r15.WritingCard;
1865417:             r1['writing'] = r15;
1865418:             r14 = r14.IpaBoardCard;
1865419:             r1['ipa_board'] = r14;
1865420:             r13 = r13.ContrastDrillCard;
1865421:             r1['contrast_drill'] = r13;
1865422:             r12 = r12.MarkdownCard;
1865423:             r1['markdown'] = r12;
1865424:             r11 = r11.TeachCard;
1865425:             r1['teach'] = r11;
1865426:             r10 = r10.NoteCard;
1865427:             r1['note'] = r10;
1865428:             r9 = r9.VocabBuilderCard;
1865429:             r1['vocab_builder'] = r9;
1865430:             r8 = r8.PatternCard;
1865431:             r1['pattern'] = r8;
1865432:             r7 = r7.PatternTrainerCard;
1865433:             r1['pattern_trainer'] = r7;
1865434:             r6 = r6.DialogueTrainerCard;
1865435:             r1['dialogue_trainer'] = r6;
1865436:             r5 = r5.DialogueCard;
1865437:             r1['dialogue'] = r5;
1865438:             r5 = null;
1865439:             r1['reading'] = r5;
1865440:             r4 = r4.TalkTimeCard;
1865441:             r1['talk_time'] = r4;
1865442:             r3 = r3.AiReportCard;
1865443:             r1['ai_report'] = r3;
1865444:             var _closure1_slot7 = r1;
```

### CardRenderer 之后的布尔/空值表

```js
1865445:             r1 = {'vocab': false, 'consonant': true, 'vowel': true, 'vowel_position': true, 'tone': true, 'phrase': true, 'grammar': true, 'theory': null, 'question': false, 'sentence': true, 'writing': true, 'ipa_board': false, 'contrast_drill': false, 'markdown': false, 'teach': false, 'note': false, 'vocab_builder': false, 'pattern': true, 'pattern_trainer': false, 'dialogue_trainer': true, 'dialogue': false, 'reading': true, 'talk_time': false, 'ai_report': true};
1865446:             r3 = function(a0) { // Original name: theory, environment: r2
1865447:                 r0 = a0;
1865448:                 r1 = r0.builtin;
```

### feature=speech_evaluate 标记

```js
1952278:                                 r1 = {'feature': 'speech_evaluate', 'endpoint': '/api/course/evaluate'};
1952279:                                 r1 = r3.bind(r4)(r6, r1);
1952280:                                 if(r1) { _fun71660_ip = 866; continue _fun71660 }
1952281: case 598:
1952282:                                 r1 = _closure1_slot27;
1952283:                                 r9 = r1.captureError;
```

### 契约违规文案

```js
1764984:                     r0 = r0.HermesInternal;
1764985:                     r7 = r0.concat;
1764986:                     r6 = 'course-v3 契约违规: ';
1764987:                     r5 = a0;
1764988:                     r0 = '（数据未过 validate-v3-spec 校验？）';
1764989:                     r5 = r7.bind(r6)(r5, r8, r0);
1764990:                     r0 = new Array(1);
1764991:                     r0[0] = r5;
```

---

## M4


### scopeQuery：CURRENT_WORD_LIST_PARAM

```js
1443429:             _fun57462: for(var _fun57462_ip = 0; ; ) switch(_fun57462_ip) {
1443430: case 0:
1443431:                 r3 = a0;
1443432:                 r0 = global;
1443433:                 r0 = r0.URLSearchParams;
1443434:                 r1 = r0.prototype;
1443435:                 r1 = Object.create(r1, {constructor: {value: r0}});
1443436:                 r6 = r1;
1443437:                 r0 = new r6[r0](r5);
1443438:                 r0 = r0 instanceof Object ? r0 : r1;
1443439:                 if(!r3) { _fun57462_ip = 58; continue _fun57462 }
1443440: case 34:
1443441:                 r2 = r0.set;
1443442:                 r1 = _closure1_slot5;
1443443:                 r1 = r1.CURRENT_WORD_LIST_PARAM;
1443444:                 r1 = r2.bind(r0)(r1, r3);
1443445: case 58:
1443446:                 return r0;
1443447:             }
1443448:         };
1443449:         var _closure1_slot11 = r0;
1443450:         r1 = global;
```

### fetchListenCounts → /api/listen/queue?countsOnly=1 → .counts

```js
1443541:             r4 = _closure1_slot11;
1443542:             r2 = undefined;
1443543:             r3 = a0;
1443544:             r6 = r4.bind(r2)(r3);
1443545:             var _closure2_slot0 = r6;
1443546:             r5 = r6.set;
1443547:             r4 = 'countsOnly';
1443548:             r3 = '1';
1443549:             r3 = r5.bind(r6)(r4, r3);
1443550:             r1 = _closure1_slot9;
1443551:             r0 = function() { // Environment: r0
1443552:                 r0 = _closure1_slot6;
1443553:                 r3 = r0.apiClient;
1443554:                 r2 = r3.get;
1443555:                 r1 = _closure2_slot0;
1443556:                 r0 = r1.toString;
1443557:                 r4 = r0.bind(r1)();
1443558:                 r0 = global;
1443559:                 r0 = r0.HermesInternal;
1443560:                 r1 = r0.concat;
1443561:                 r0 = '/api/listen/queue?';
1443562:                 r1 = r1.bind(r0)(r4);
1443563:                 r0 = {};
1443564:                 r4 = true;
1443565:                 r0['suppressPaymentRequired'] = r4;
1443566:                 r2 = r2.bind(r3)(r1, r0);
1443567:                 r1 = r2.then;
1443568:                 r0 = function(a0) { // Environment: r0
1443569:                     r0 = a0;
1443570:                     r0 = r0.counts;
```

### fetchListenQueue 参数集

```js
1443591:                 r4 = 'source';
1443592:                 r4 = r7.bind(r6)(r4, r5);
1443593:                 r4 = r3.shuffle;
1443594:                 if(!r4) { _fun57466_ip = 77; continue _fun57466 }
1443595: case 58:
1443596:                 r7 = r6.set;
1443597:                 r5 = 'shuffle';
1443598:                 r4 = '1';
1443599:                 r4 = r7.bind(r6)(r5, r4);
1443600: case 77:
1443601:                 r4 = r3.fromStart;
1443602:                 if(!r4) { _fun57466_ip = 105; continue _fun57466 }
1443603: case 86:
1443604:                 r7 = r6.set;
1443605:                 r5 = 'fromStart';
1443606:                 r4 = '1';
1443607:                 r4 = r7.bind(r6)(r5, r4);
1443608: case 105:
1443609:                 r4 = r3.afterWordId;
1443610:                 if(!r4) { _fun57466_ip = 135; continue _fun57466 }
1443611: case 114:
1443612:                 r7 = r6.set;
1443613:                 r5 = r3.afterWordId;
1443614:                 r4 = 'afterWordId';
1443615:                 r4 = r7.bind(r6)(r4, r5);
1443616: case 135:
1443617:                 r4 = r3.beforeWordId;
1443618:                 if(!r4) { _fun57466_ip = 165; continue _fun57466 }
1443619: case 144:
1443620:                 r5 = r6.set;
1443621:                 r4 = r3.beforeWordId;
1443622:                 r3 = 'beforeWordId';
1443623:                 r3 = r5.bind(r6)(r3, r4);
1443624: case 165:
1443625:                 r1 = _closure1_slot9;
1443626:                 r0 = function() { // Environment: r0
1443627:                     r0 = _closure1_slot6;
1443628:                     r3 = r0.apiClient;
1443629:                     r2 = r3.get;
1443630:                     r1 = _closure2_slot0;
1443631:                     r0 = r1.toString;
1443632:                     r4 = r0.bind(r1)();
1443633:                     r0 = global;
1443634:                     r0 = r0.HermesInternal;
```

### fetchListenPreview → previewOnly=1

```js
1443661:             r4 = 'previewOnly';
1443662:             r3 = '1';
1443663:             r3 = r5.bind(r6)(r4, r3);
1443664:             r1 = _closure1_slot9;
1443665:             r0 = function() { // Environment: r0
1443666:                 r0 = _closure1_slot6;
1443667:                 r3 = r0.apiClient;
1443668:                 r2 = r3.get;
1443669:                 r1 = _closure2_slot0;
1443670:                 r0 = r1.toString;
1443671:                 r4 = r0.bind(r1)();
1443672:                 r0 = global;
1443673:                 r0 = r0.HermesInternal;
1443674:                 r1 = r0.concat;
1443675:                 r0 = '/api/listen/queue?';
1443676:                 r1 = r1.bind(r0)(r4);
1443677:                 r0 = {};
1443678:                 r4 = true;
1443679:                 r0['suppressPaymentRequired'] = r4;
1443680:                 r0 = r2.bind(r3)(r1, r0);
```

### fetchListenUnits → POST /api/listen/units {items} → .units

```js
1443691:             r1 = undefined;
1443692:             r0 = function() { // Environment: r0
1443693:                 r0 = _closure1_slot6;
1443694:                 r4 = r0.apiClient;
1443695:                 r3 = r4.post;
1443696:                 r2 = {};
1443697:                 r0 = _closure2_slot0;
1443698:                 r2['items'] = r0;
1443699:                 r1 = {};
1443700:                 r0 = true;
1443701:                 r1['suppressPaymentRequired'] = r0;
1443702:                 r0 = '/api/listen/units';
1443703:                 r2 = r3.bind(r4)(r0, r2, r1);
1443704:                 r1 = r2.then;
1443705:                 r0 = function(a0) { // Environment: r0
1443706:                     r0 = a0;
1443707:                     r0 = r0.units;
1443708:                     return r0;
```

### postListenProgress → POST /api/listen/progress → .freeSecondsLeft

```js
1443721:             r1 = undefined;
1443722:             r0 = function() { // Environment: r0
1443723:                 r0 = _closure1_slot6;
1443724:                 r4 = r0.apiClient;
1443725:                 r3 = r4.post;
1443726:                 r2 = _closure2_slot0;
1443727:                 r1 = {};
1443728:                 r0 = true;
1443729:                 r1['suppressPaymentRequired'] = r0;
1443730:                 r0 = '/api/listen/progress';
1443731:                 r2 = r3.bind(r4)(r0, r2, r1);
1443732:                 r1 = r2.then;
1443733:                 r0 = function(a0) { // Environment: r0
1443734:                     r0 = a0;
1443735:                     r0 = r0.freeSecondsLeft;
1443736:                     return r0;
1443737:                 };
1443738:                 r0 = r1.bind(r2)(r0);
```

### 错误码 LISTEN_CURSOR_NOT_FOUND / LISTEN_INVALID_WORD / isListenBadRequest

```js
1443487:                 r0 = r2 === r1;
1443488: case 55:
1443489:                 return r0;
1443490:             }
```

```js
1443517:                 r0 = r2 === r1;
1443518: case 73:
1443519:                 return r0;
1443520:             }
```

### ListenQuotaExceededError + LISTEN_DAILY_LIMIT

```js
1443788:                 r4 = this;
1443789:                 r1 = _closure1_slot2;
1443790:                 r1 = r1.default;
1443791:                 r3 = _closure2_slot0;
1443792:                 r2 = undefined;
1443793:                 r1 = r1.bind(r2)(r4, r3);
1443794:                 r0 = _closure1_slot3;
1443795:                 r1 = r0.default;
1443796:                 r0 = ['LISTEN_DAILY_LIMIT'];
1443797:                 r0 = r1.bind(r2)(r4, r3, r0);
1443798:                 r1 = 'ListenQuotaExceededError';
1443799:                 r0['name'] = r1;
1443800:                 return r0;
1443801:             };
```

### LISTEN_SOURCES / defaultListenSource

```js
1443902:         r3 = r5.bind(r6)(r2, r3, r4);
1443903:         r3 = function(a0) { // Original name: defaultListenSource, environment: r1
1443904:             _fun57480: for(var _fun57480_ip = 0; ; ) switch(_fun57480_ip) {
1443905: case 0:
1443906:                 r0 = a0;
1443907:                 r2 = r0.review;
1443908:                 r1 = 0;
1443909:                 if(!(!(r2 > r1))) { _fun57480_ip = 37; continue _fun57480 }
1443910: case 15:
1443911:                 r0 = r0.learned;
1443912:                 if(!(!(r0 > r1))) { _fun57480_ip = 31; continue _fun57480 }
1443913: case 25:
1443914:                 r0 = 'new';
1443915:                 return r0;
1443916: case 31:
1443917:                 r0 = 'learned';
1443918:                 return r0;
1443919: case 37:
1443920:                 r0 = 'review';
1443921:                 return r0;
1443922:             }
1443923:         };
1443924:         r2['defaultListenSource'] = r3;
1443925:         r3 = function(a0, a1) { // Original name: isLastThaiToggle, environment: r1
1443926:             _fun57481: for(var _fun57481_ip = 0; ; ) switch(_fun57481_ip) {
1443927: case 0:
1443928:                 r2 = a0;
1443929:                 r0 = a1;
1443930:                 r1 = 'playWord';
1443931:                 if(!(r0 !== r1)) { _fun57481_ip = 22; continue _fun57481 }
```

### useListenSessionStore 初始 state

```js
1994024:         r3 = {'status': 'idle', 'source': 'review', 'scope': 'all', 'queue': null, 'units': null, 'index': 0, 'segmentIndex': 0, 'currentSegment': null, 'freeSecondsLeft': null, 'error': null, 'startOrdinal': 1, 'total': 0, 'hasMore': false, 'nextAfterWordId': null, 'hasPrevious': false, 'prevBeforeWordId': null, 'loadingPrevious': false, 'loadingMore': false, 'failedPrevious': false, 'failedMore': false};
1994025:         r4 = new Array(0);
1994026:         r3['queue'] = r4;
```

### applyFreeSeconds 定义

```js
1993285:                 _fun72593: for(var _fun72593_ip = 0; ; ) switch(_fun72593_ip) {
1993286: case 0:
1993287:                     r3 = a0;
1993288:                     r1 = _closure1_slot20;
1993289:                     r0 = undefined;
1993290:                     r2 = r1.bind(r0)();
1993291:                     r1 = r2.setFreeSecondsLeft;
1993292:                     r1 = r1.bind(r2)(r3);
1993293:                     r2 = null;
1993294:                     if(!(r3 !== r2)) { _fun72593_ip = 43; continue _fun72593 }
1993295: case 33:
1993296:                     r1 = 1000;
1993297:                     r2 = r3 * r1;
1993298: case 43:
```

### 上报 body {seconds, current{wordId}} + applyFreeSeconds

```js
1992845:                                     r2 = a1;
1992846:                                     if(!r2) { _fun72578_ip = 67; continue _fun72578 }
1992847: case 57:
1992848:                                     r5 = _closure3_slot3;
1992849:                                     r2 = null;
1992850:                                     if(!(r5 === r2)) { _fun72578_ip = 71; continue _fun72578 }
1992851: case 67:
1992852:                                     r2 = {};
1992853:                                     _fun72578_ip = 91; continue _fun72578;
1992854: case 71:
1992855:                                     r5 = {};
1992856:                                     r6 = {};
1992857:                                     r7 = _closure3_slot3;
1992858:                                     r6['wordId'] = r7;
1992859:                                     r5['current'] = r6;
1992860:                                     r2 = r5;
1992861: case 91:
1992862:                                     r9 = r1;
1992863:                                     r8 = r2;
1992864:                                     r2 = copyDataProperties(r9, r8);
1992865:                                     r2 = undefined;
1992866:                                     r1 = r4.bind(r2)(r1);
1992867:                                     SaveGenerator(address=112);
1992868: case 110:
1992869:                                     return r1;
1992870: case 112:
1992871:                                     ResumeGenerator(result_out_reg=1, return_bool_out_reg=4);
1992872:                                     if(r4) { _fun72578_ip = 157; continue _fun72578 }
1992873: case 118:
1992874:                                     r5 = _closure3_slot1;
1992875:                                     r4 = _closure3_slot0;
1992876:                                     r4 = r4.generation;
1992877:                                     if(!(r5 === r4)) { _fun72578_ip = 154; continue _fun72578 }
1992878: case 136:
1992879:                                     r4 = _closure3_slot0;
1992880:                                     r3 = r4.applyFreeSeconds;
1992881:                                     r3 = r3.bind(r4)(r1);
1992882:                                     return r2;
1992883: case 154:
1992884:                                     return r2;
1992885: case 157:
1992886:                                     return r1;
```

### DEFAULT_LISTEN_SETTINGS

```js
1994554:         r0 = r3.bind(r4)(r5, r0, r2);
1994555:         r0 = {'playWord': true, 'playMeaning': true, 'playExample': true, 'playTranslation': true, 'order': 'thaiFirst', 'repeat': 2, 'wordRate': 1, 'exampleRate': 0.8, 'gap': 'medium', 'loop': false};
1994556:         var _closure1_slot0 = r0;
1994557:         r0 = undefined;
```

### 静音资产 silence-600 等（gap 填充）

```js
1994573:         r4 = [1];
1994574:         r1['scales'] = r4;
1994575:         r4 = ['683200cc982b1d2f164ed12ddf64254e'];
1994576:         r1['fileHashes'] = r4;
1994577:         r2 = r2.bind(r3)(r1);
1994578:         r1 = a4;
1994579:         r1['exports'] = r2;
1994580:         return r0;
1994581:     };
1994582:     r8 = 8797;
1994583:     r7 = [111];
1994584:     r7 = r10.bind(r2)(r9, r8, r7);
```

### LISTEN_PROGRESS_SAMPLE_RATE 常量名

```js
793611:             r0 = 'LISTEN_PROGRESS_SAMPLE_RATE';
793612:             r0 = r6.bind(r7)(r1, r0, r5);
793613:             r0 = function(a0) { // Original name: trackListenStarted, environment: r2
793614:                 _fun25738: for(var _fun25738_ip = 0; ; ) switch(_fun25738_ip) {
```

---

## M5


### TYPING_V3_LEVELS=[1,3,4,5,6,7] / isTypingV3Level

```js
2094952:             r0 = _closure1_slot0;
2094953:             return r0;
2094954:         };
2094955:         r3['get'] = r0;
2094956:         r0 = 'TYPING_V3_LEVELS';
2094957:         r0 = r4.bind(r5)(r2, r0, r3);
2094958:         r0 = function(a0) { // Original name: isTypingV3Level, environment: r1
2094959:             r2 = _closure1_slot0;
2094960:             r1 = r2.includes;
2094961:             r0 = a0;
2094962:             r0 = r1.bind(r2)(r0);
2094963:             return r0;
2094964:         };
2094965:         r2['isTypingV3Level'] = r0;
2094966:         r0 = [1, 3, 4, 5, 6, 7];
2094967:         var _closure1_slot0 = r0;
```

### 打字 stats-only：limit=0 → .stats

```js
2092857:                                 r3 = r3.HermesInternal;
2092858:                                 r8 = r3.concat;
2092859:                                 r7 = '/api/training/typing/v3/session?level=';
2092860:                                 r3 = '&limit=0';
2092861:                                 r3 = r8.bind(r7)(r9, r3);
2092862:                                 r3 = r5.bind(r6)(r3);
2092863:                                 SaveGenerator(address=90);
2092864: case 88:
2092865:                                 return r3;
2092866: case 90:
2092867:                                 ResumeGenerator(result_out_reg=3, return_bool_out_reg=5);
2092868:                                 if(r5) { _fun74918_ip = 113; continue _fun74918 }
```

```js
2092885:                                 r3 = r5 instanceof r3;
2092886:                                 if(!r3) { _fun74918_ip = 164; continue _fun74918 }
2092887: case 152:
2092888:                                 r3 = r1;
2092889:                                 r3 = r3.isUnauthorized;
2092890:                                 if(r3) { _fun74918_ip = 206; continue _fun74918 }
2092891: case 164:
2092892:                                 r3 = global;
2092893:                                 r6 = r3.console;
2092894:                                 r5 = r6.error;
```

### 打字会话：?level=&limit= → .sentences

```js
2093011:                             r11 = _closure2_slot8;
2093012:                             r10 = _closure2_slot10;
2093013:                             r1 = global;
2093014:                             r1 = r1.HermesInternal;
2093015:                             r9 = r1.concat;
2093016:                             r8 = '/api/training/typing/v3/session?level=';
2093017:                             r1 = '&limit=';
2093018:                             r1 = r9.bind(r8)(r11, r1, r10);
2093019:                             r1 = r6.bind(r7)(r1);
2093020:                             SaveGenerator(address=106);
2093021: case 104:
2093022:                             return r1;
2093023: case 106:
2093024:                             ResumeGenerator(result_out_reg=1, return_bool_out_reg=6);
2093025:                             if(r6) { _fun74923_ip = 270; continue _fun74923 }
2093026: case 115:
2093027:                             r3 = r1;
2093028:                             r6 = r1.sentences;
2093029:                             r7 = r6.length;
2093030:                             r6 = 0;
2093031:                             if(!(r7 !== r6)) { _fun74923_ip = 232; continue _fun74923 }
2093032: case 135:
2093033:                             r8 = _closure2_slot14;
2093034:                             r7 = r3.sentences;
```

### 打字提交 POST /api/training/typing/v3/session

```js
2093331:                         };
2093332:                         r2 = r3.bind(r0)(r2);
2093333:                         r3 = r1;
2093334:                         r2 = r3[Symbol.iterator];
2093335:                         r3 = r2().next;
2093336:                         r1 = '/api/training/typing/v3/session';
2093337: case 270:
2093338:                         r7 = r3().value;
```

### 音节 GET /api/training/syllable/session (+currentWordListPath, unitId)

```js
2092037:                 r10 = r2;
2092038:                 r9 = r1;
2092039:                 r1 = new r10[r3](r9, r8);
2092040:                 r4 = r1 instanceof Object ? r1 : r2;
2092041:                 r1 = r0.unitId;
2092042:                 if(!r1) { _fun74892_ip = 121; continue _fun74892 }
2092043: case 100:
2092044:                 r2 = r4.set;
2092045:                 r1 = r0.unitId;
2092046:                 r0 = 'unitId';
2092047:                 r0 = r2.bind(r4)(r0, r1);
2092048: case 121:
2092049:                 r1 = _closure1_slot0;
2092050:                 r2 = r1.apiClient;
2092051:                 r1 = r2.get;
2092052:                 r0 = _closure1_slot1;
2092053:                 r3 = r0.currentWordListPath;
2092054:                 r0 = '/api/training/syllable/session';
2092055:                 r0 = r3.bind(r6)(r0, r4, r5);
2092056:                 r0 = r1.bind(r2)(r0);
2092057:                 return r0;
2092058:             }
2092059:         };
2092060:         r1['fetchSyllableSession'] = r0;
2092061:         r0 = 0;
2092062:         r1 = r4[r0];
```

### 音节 POST {wordId, isCorrect}（fire-and-forget）

```js
2085747: case 77:
2085748:                         r3 = _closure1_slot20;
2085749:                         r5 = r3.apiClient;
2085750:                         r4 = r5.post;
2085751:                         r3 = {};
2085752:                         r6 = r6.word;
2085753:                         r6 = r6.id;
2085754:                         r3['wordId'] = r6;
2085755:                         r3['isCorrect'] = r2;
2085756:                         r2 = '/api/training/syllable/session';
2085757:                         r3 = r4.bind(r5)(r2, r3);
2085758:                         r2 = r3.catch;
2085759:                         r1 = function() { // Environment: r1
2085760:                             r0 = undefined;
2085761:                             return r0;
2085762:                         };
```

### 字母训练结果 POST /api/letter-training/result

```js
2078959:                                 r3 = {};
2078960:                                 r6 = r2.groupId;
2078961:                                 r3['groupId'] = r6;
2078962:                                 r6 = r2.totalCards;
2078963:                                 r3['totalCards'] = r6;
2078964:                                 r6 = r2.attempts;
2078965:                                 r3['attempts'] = r6;
2078966:                                 r6 = global;
2078967:                                 r8 = r6.Math;
2078968:                                 r7 = r8.max;
2078969:                                 r9 = r6.Date;
2078970:                                 r6 = r9.now;
2078971:                                 r6 = r6.bind(r9)();
2078972:                                 r2 = r2.startedAt;
2078973:                                 r6 = r6 - r2;
2078974:                                 r2 = 0;
2078975:                                 r2 = r7.bind(r8)(r2, r6);
2078976:                                 r3['durationMs'] = r2;
2078977:                                 r2 = '/api/letter-training/result';
2078978:                                 r2 = r4.bind(r5)(r2, r3);
2078979:                                 SaveGenerator(address=160);
2078980: case 158:
```

### 用户发音上传 POST /api/pronunciations

```js
2036717:                                 r5 = _closure1_slot14;
2036718:                                 r7 = r5.apiClient;
2036719:                                 r6 = r7.post;
2036720:                                 r5 = {};
2036721:                                 r9 = _closure2_slot1;
2036722:                                 r5['globalWordId'] = r9;
2036723:                                 r5['audioData'] = r8;
2036724:                                 r8 = _closure2_slot10;
2036725:                                 r8 = r8.score;
2036726:                                 r5['score'] = r8;
2036727:                                 r5['acceptConsent'] = r4;
2036728:                                 r4 = '/api/pronunciations';
2036729:                                 r4 = r6.bind(r7)(r4, r5);
2036730:                                 SaveGenerator(address=151);
2036731: case 149:
2036732:                                 return r4;
2036733: case 151:
2036734:                                 ResumeGenerator(result_out_reg=4, return_bool_out_reg=5);
```

### initials.ts 缺失报错（本地题库证据）

```js
2050549:                     r0 = 'initials.ts 里没有 ';
2050550:                     r4 = r1.bind(r0)(r3);
2050551:                     r1 = r2.prototype;
2050552:                     r1 = Object.create(r1, {constructor: {value: r2}});
```

---

## M6


### cap/usage fetcher

```js
949247:             r0 = _closure1_slot0;
949248:             r2 = r0.apiClient;
949249:             r1 = r2.get;
949250:             r0 = '/api/cap/usage';
949251:             r0 = r1.bind(r2)(r0);
949252:             return r0;
```

### fetchCapEntries / fetchCapEntry

```js
1451976:                 r0 = '&cursor=';
1451977:                 r5 = r3.bind(r0)(r4);
1451978: case 65:
1451979:                 r0 = global;
1451980:                 r0 = r0.HermesInternal;
1451981:                 r4 = r0.concat;
1451982:                 r3 = '/api/cap/entries?limit=';
1451983:                 r0 = a0;
1451984:                 r0 = r4.bind(r3)(r0, r5);
1451985:                 r0 = r1.bind(r2)(r0);
1451986:                 return r0;
1451987:             }
1451988:         };
1451989:         r1['fetchCapEntries'] = r0;
1451990:         r0 = function(a0) { // Original name: fetchCapEntry, environment: r2
1451991:             r0 = _closure1_slot0;
1451992:             r2 = r0.apiClient;
1451993:             r1 = r2.get;
1451994:             r0 = global;
1451995:             r5 = r0.encodeURIComponent;
1451996:             r4 = undefined;
1451997:             r3 = a0;
1451998:             r4 = r5.bind(r4)(r3);
1451999:             r0 = r0.HermesInternal;
1452000:             r3 = r0.concat;
1452001:             r0 = '/api/cap/entries?entryId=';
1452002:             r0 = r3.bind(r0)(r4);
1452003:             r2 = r1.bind(r2)(r0);
1452004:             r1 = r2.then;
1452005:             r0 = function(a0) { // Environment: r0
```

### cap/collect：mlLabels + matchMethod + aspect

```js
1453451:                                 if(r10) { _fun57748_ip = 185; continue _fun57748 }
1453452: case 181:
1453453:                                 r10 = {};
1453454:                                 _fun57748_ip = 226; continue _fun57748;
1453455: case 185:
1453456:                                 r11 = {};
1453457:                                 r13 = {};
1453458:                                 r12 = r1;
1453459:                                 r12 = r12.category;
1453460:                                 r13['label'] = r12;
1453461:                                 r12 = 1;
1453462:                                 r13['confidence'] = r12;
1453463:                                 r12 = new Array(1);
1453464:                                 r12[0] = r13;
1453465:                                 r11['mlLabels'] = r12;
1453466:                                 r10 = r11;
1453467: case 226:
1453468:                                 r16 = r7;
1453469:                                 r15 = r10;
1453470:                                 r10 = copyDataProperties(r16, r15);
1453471:                                 r11 = r1.matchMethod;
1453472:                                 r10 = 'matchMethod';
1453473:                                 r7[10] = r11;
1453474:                                 r10 = r1.aspect;
1453475:                                 r1 = 'aspect';
1453476:                                 r7[1] = r10;
1453477:                                 r1 = '/api/cap/collect';
1453478:                                 r1 = r8.bind(r9)(r1, r7);
1453479:                                 SaveGenerator(address=282);
1453480: case 280:
1453481:                                 return r1;
1453482: case 282:
```

### cap/enrich?globalWordId=

```js
1456225:                                         r9 = r6.concat;
1456226:                                         r6 = '/api/cap/enrich?globalWordId=';
1456227:                                         r9 = r9.bind(r6)(r15);
1456228:                                         r6 = {};
1456229:                                         r14 = _closure1_slot33;
1456230:                                         r6['timeoutMs'] = r14;
```

### cap/snap：imageBase64 + imageFormat + timeout

```js
1457725:                                 r16 = r16.base64;
1457726:                                 r17['imageBase64'] = r16;
1457727:                                 r17['imageFormat'] = r5;
1457728:                                 r16 = {};
1457729:                                 r5 = _closure1_slot33;
1457730:                                 r16['timeoutMs'] = r5;
1457731:                                 r5 = '/api/cap/snap';
1457732:                                 r17 = r19.bind(r21)(r5, r17, r16);
1457733:                                 r16 = _closure1_slot33;
1457734:                                 r5 = 'api_timeout';
1457735:                                 r5 = r18.bind(r1)(r17, r16, r5);
1457736:                                 SaveGenerator(address=234);
1457737: case 232:
1457738:                                 return r5;
1457739: case 234:
1457740:                                 ResumeGenerator(result_out_reg=5, return_bool_out_reg=16);
```

### lens/sentence 与 lens/captures

```js
1495689:                         r2 = r12.bind(r13)(r2, r11);
1495690:                         SaveGenerator(address=89);
1495691: case 87:
```

```js
1499929:                             r1 = r4.bind(r1)(r5);
1499930:                             r1 = r2.bind(r3)(r1);
1499931:                             return r1;
```

```js
1499972:                             r1 = r4.bind(r1)(r5);
1499973:                             r1 = r2.bind(r3)(r1);
1499974:                             SaveGenerator(address=74);
```

---

## M7


### ConversationChat：DefaultChatTransport api=/api/ai/conversation/chat

```js
1507956:                 var _closure2_slot30 = r6;
1507957:                 r6 = _closure1_slot4;
1507958:                 r6 = r6.useRef;
1507959:                 r45 = r6.bind(r3)(r26);
1507960:                 var _closure2_slot31 = r45;
1507961:                 r6 = _closure1_slot4;
1507962:                 r13 = r6.useMemo;
1507963:                 r6 = new Array(1);
1507964:                 r6[0] = r5;
1507965:                 r5 = function() { // Environment: r11
1507966:                     r0 = _closure1_slot13;
1507967:                     r2 = r0.DefaultChatTransport;
1507968:                     r0 = {};
1507969:                     r3 = _closure1_slot27;
1507970:                     r5 = r3.resolveApiUrl;
1507971:                     r4 = undefined;
1507972:                     r3 = '/api/ai/conversation/chat';
1507973:                     r3 = r5.bind(r4)(r3);
1507974:                     r0['api'] = r3;
1507975:                     r3 = function() { // Environment: r1
1507976:                         r1 = _closure1_slot2;
1507977:                         r3 = r1.default;
```

### chat 请求经 aiFetch 包装

```js
1507991:                                     r4 = undefined;
1507992:                                     r7 = undefined;
1507993:                                     r1 = _closure1_slot25;
1507994:                                     r10 = r1.aiFetch;
1507995:                                     r9 = a0;
1507996:                                     r1 = a1;
1507997:                                     r1 = r10.bind(r8)(r9, r1);
1507998:                                     SaveGenerator(address=51);
1507999: case 49:
1508000:                                     return r1;
1508001: case 51:
1508002:                                     ResumeGenerator(result_out_reg=1, return_bool_out_reg=9);
```

### ai-consent 读/写/撤销

```js
904803:                             _fun29978: for(var _fun29978_ip = 0; ; ) switch(_fun29978_ip) {
904804: case 0:
904805:                                 StartGenerator();
904806:                                 ResumeGenerator(result_out_reg=0, return_bool_out_reg=1);
904807:                                 if(r1) { _fun29978_ip = 194; continue _fun29978 }
904808: case 10:
904809:                                 r4 = undefined;
904810:                                 r6 = undefined;
904811:                                 r3 = _closure2_slot0;
904812:                                 r1 = {};
```

```js
904996:                         r0 = undefined;
904997:                         r3 = _closure3_slot0;
904998:                         r2 = r3.apply;
904999:                         r0 = arguments;
905000:                         r1 = r0;
905001:                         r0 = this;
```

```js
905101:                         r0 = undefined;
905102:                         r3 = _closure3_slot0;
905103:                         r2 = r3.apply;
905104:                         r0 = arguments;
905105:                         r1 = r0;
905106:                         r0 = this;
```

### aiQuotaErrorMessage

```js
934677:             _fun30914: for(var _fun30914_ip = 0; ; ) switch(_fun30914_ip) {
934678: case 0:
934679:                 r2 = a0;
934680:                 r1 = r2;
934681:                 r0 = undefined;
934682:                 if(r2) { _fun30914_ip = 15; continue _fun30914 }
934683: case 11:
934684:                 r2 = null;
934685:                 return r2;
934686: case 15: // try_start_0
```

### preloadConversationChat

```js
1506392:             _fun59175: for(var _fun59175_ip = 0; ; ) switch(_fun59175_ip) {
1506393: case 0:
1506394:                 r1 = _closure1_slot2;
1506395:                 if(r1) { _fun59175_ip = 71; continue _fun59175 }
1506396: case 10:
1506397:                 r3 = _closure1_slot0;
1506398:                 r1 = _closure1_slot1;
1506399:                 r2 = 1;
1506400:                 r2 = r1[r2];
1506401:                 r4 = undefined;
1506402:                 r3 = r3.bind(r4)(r2);
1506403:                 r2 = 0;
```

---

## M8


### fetchDashboard → GET /api/dashboard

```js
1408026:                 r2 = r1.apiClient;
1408027:                 r1 = r2.get;
1408028:                 r0 = _closure1_slot1;
1408029:                 r3 = r0.currentWordListPath;
1408030:                 r0 = '/api/dashboard';
1408031:                 r0 = r3.bind(r5)(r0, r5, r4);
1408032:                 r0 = r1.bind(r2)(r0);
1408033:                 return r0;
1408034:             }
1408035:         };
```

### LeaderboardPreview → /api/leaderboard?type=weekly&limit=

```js
1445287:                 r0 = r3.bind(r0)(r4);
1445288:                 r0 = r1.bind(r2)(r0);
1445289:                 return r0;
1445290:             };
1445291:             r0 = new Array(0);
1445292:             r0 = r2.bind(r3)(r1, r0);
1445293:             r7 = r0.data;
1445294:             var _closure2_slot2 = r7;
1445295:             r1 = r0.isLoading;
1445296:             var _closure2_slot3 = r1;
```

### unread-count → .unreadCount

```js
1408112:                         r3 = r2.bind(r3)(r1);
1408113:                         r2 = r3.then;
1408114:                         r1 = function(a0) { // Environment: r0
1408115:                             _fun56361: for(var _fun56361_ip = 0; ; ) switch(_fun56361_ip) {
1408116: case 0:
1408117:                                 r0 = _closure3_slot0;
1408118:                                 if(r0) { _fun56361_ip = 41; continue _fun56361 }
1408119: case 10:
1408120:                                 r2 = _closure2_slot1;
1408121:                                 r0 = a0;
1408122:                                 r1 = r0.unreadCount;
1408123:                                 r0 = null;
1408124:                                 if(!(r1 == r0)) { _fun56361_ip = 34; continue _fun56361 }
1408125: case 32:
1408126:                                 r1 = 0;
1408127: case 34:
```

### /api/statistics 响应字段

```js
1804821:                         r5['correctRate'] = r12;
1804822:                         r12 = r10.value;
1804823:                         r12 = r12.correctRateChange;
1804824:                         if(!(r12 == r11)) { _fun68122_ip = 420; continue _fun68122 }
1804825: case 418:
1804826:                         r12 = null;
1804827: case 420:
1804828:                         r5['correctRateChange'] = r12;
1804829:                         r12 = r10.value;
1804830:                         r12 = r12.calendarData;
1804831:                         if(!(r12 == r11)) { _fun68122_ip = 443; continue _fun68122 }
1804832: case 441:
1804833:                         r12 = null;
1804834: case 443:
1804835:                         r5['calendarData'] = r12;
1804836:                         r10 = r10.value;
1804837:                         r10 = r10.totalXP;
1804838:                         if(!(r10 == r11)) { _fun68122_ip = 466; continue _fun68122 }
1804839: case 464:
1804840:                         r10 = null;
1804841: case 466:
1804842:                         r5['totalXP'] = r10;
1804843: case 472:
1804844:                         r10 = r7.status;
1804845:                         if(!(r10 !== r9)) { _fun68122_ip = 531; continue _fun68122 }
1804846: case 481:
1804847:                         r10 = _closure1_slot6;
1804848:                         r13 = r10.studyLogger;
1804849:                         r12 = r13.warn;
1804850:                         r11 = {};
```

---

## M9


### get-session / fetchUser / setUser / clear

```js
904413:                                 r8 = r14.bind(r8)(r15);
904414:                                 r8 = r11.bind(r12)(r8);
904415:                                 SaveGenerator(address=286);
904416: case 284:
904417:                                 return r8;
904418: case 286:
```

```js
904676:                         r0 = undefined;
904677:                         r3 = _closure3_slot0;
904678:                         r2 = r3.apply;
904679:                         r0 = arguments;
904680:                         r1 = r0;
904681:                         r0 = this;
904682:                         r0 = r2.bind(r3)(r0, r1);
904683:                         return r0;
904684:                     };
904685:                     return r0;
904686:                 };
904687:                 r2 = undefined;
904688:                 r2 = r3.bind(r2)();
904689:                 r0['fetchUser'] = r2;
904690:                 r2 = function(a0) { // Original name: setUser, environment: r1
904691:                     r2 = _closure2_slot0;
904692:                     r1 = {};
904693:                     r0 = a0;
904694:                     r1['user'] = r0;
904695:                     r0 = undefined;
904696:                     r0 = r2.bind(r0)(r1);
904697:                     return r0;
904698:                 };
904699:                 r0['setUser'] = r2;
904700:                 r1 = function() { // Original name: clear, environment: r1
904701:                     r2 = _closure2_slot0;
```

### user/preferences 读写

```js
908743:             r0 = _closure1_slot0;
908744:             r2 = r0.apiClient;
908745:             r1 = r2.get;
908746:             r0 = '/api/user/preferences';
908747:             r0 = r1.bind(r2)(r0);
908748:             return r0;
908749:         };
908750:         r1['fetchUserPreferences'] = r0;
908751:         r0 = function(a0, a1) { // Original name: updateUserPreferences, environment: r2
908752:             _fun30076: for(var _fun30076_ip = 0; ; ) switch(_fun30076_ip) {
908753: case 0:
908754:                 r5 = a0;
908755:                 r4 = a1;
908756:                 r0 = _closure1_slot0;
```

### iap/apple/account-token & verify

```js
935920:                         r1 = r2.bind(r3)(r1);
935921:                         SaveGenerator(address=38);
935922: case 36:
935923:                         return r1;
935924: case 38:
935925:                         ResumeGenerator(result_out_reg=1, return_bool_out_reg=2);
```

```js
936057:                             if(r5) { _fun30976_ip = 94; continue _fun30976 }
936058: case 35:
936059:                             r5 = global;
936060:                             r7 = r5.Error;
936061:                             r10 = _closure2_slot1;
936062:                             r5 = r5.HermesInternal;
936063:                             r8 = r5.concat;
936064:                             r6 = 'Apple purchase ';
936065:                             r5 = ' has no purchaseToken (jwsRepresentation).';
936066:                             r12 = r8.bind(r6)(r10, r5);
936067:                             r6 = r7.prototype;
936068:                             r6 = Object.create(r6, {constructor: {value: r7}});
936069:                             r13 = r6;
936070:                             r5 = new r13[r7](r12, r11);
936071:                             r5 = r5 instanceof Object ? r5 : r6;
936072:                             throw r5;
936073: case 94:
936074:                             r6 = _closure1_slot7;
936075:                             r8 = r6.apiClient;
936076:                             r7 = r8.post;
936077:                             r6 = {};
936078:                             r6['signedTransaction'] = r3;
936079:                             r3 = '/api/iap/apple/verify';
936080:                             r3 = r7.bind(r8)(r3, r6);
936081:                             SaveGenerator(address=134);
936082: case 132:
```

### subscription/sync

```js
1408860:             r0 = _closure1_slot0;
1408861:             r2 = r0.apiClient;
1408862:             r1 = r2.post;
1408863:             r0 = '/api/subscription/sync';
1408864:             r0 = r1.bind(r2)(r0);
1408865:             return r0;
1408866:         };
1408867:         var _closure1_slot1 = r1;
```

### promo/active / referral/code / validate

```js
1413495:                                 r3 = r1.apiClient;
1413496:                                 r2 = r3.get;
1413497:                                 r1 = '/api/promo/active';
1413498:                                 r1 = r2.bind(r3)(r1);
1413499:                                 return r1;
1413500: case 54:
```

```js
1803442:                         r3 = r4.get;
1803443:                         r2 = '/api/referral/code';
1803444:                         r3 = r3.bind(r4)(r2);
1803445:                         r2 = r3.then;
1803446:                         r1 = _closure2_slot5;
1803447:                         r3 = r2.bind(r3)(r1);
```

```js
1400189:                         r1 = r1.HermesInternal;
1400190:                         r4 = r1.concat;
1400191:                         r1 = '/api/referral/validate?code=';
1400192:                         r1 = r4.bind(r1)(r5);
1400193:                         r3 = r2.bind(r3)(r1);
1400194:                         r2 = r3.then;
```

### messages 列表/游标/read-all

```js
2005044:                                 r3 = r5;
2005045:                                 r6 = '/api/messages';
2005046:                                 if(!r3) { _fun72880_ip = 103; continue _fun72880 }
2005047: case 53:
2005048:                                 r3 = global;
2005049:                                 r7 = r3.encodeURIComponent;
2005050:                                 r9 = r7.bind(r1)(r5);
2005051:                                 r8 = _closure1_slot20;
2005052:                                 r3 = r3.HermesInternal;
2005053:                                 r7 = r3.concat;
2005054:                                 r5 = '/api/messages?cursor=';
2005055:                                 r3 = '&limit=';
2005056:                                 r6 = r7.bind(r5)(r9, r3, r8);
2005057: case 103:
```

```js
2005580:                     r1 = r2.bind(r0)(r1);
2005581:                     r2 = _closure1_slot22;
2005582:                     r1 = '/api/messages/read-all';
2005583:                     r1 = r2.bind(r0)(r1);
2005584:                     return r0;
2005585:                 };
```

### delete-account

```js
2021017:                             r4 = r1.apiClient;
2021018:                             r2 = r4.delete;
2021019:                             r1 = '/api/user/delete-account';
2021020:                             r1 = r2.bind(r4)(r1);
2021021:                             SaveGenerator(address=43);
2021022: case 41:
```

### RevenueCat: isRevenueCatConfigured / shouldUseBrowserMode

```js
538959:                             r1 = _closure1_slot9;
538960:                             r1 = r1.isRevenueCatConfigured;
538961:                             r1 = r1.bind(r5)();
538962:                             if(!r1) { _fun17109_ip = 315; continue _fun17109 }
```

```js
807509:                 r1 = r2.log;
807510:                 r0 = 'Web platform detected. Using RevenueCat in Browser Mode.';
807511:                 r0 = r1.bind(r2)(r0);
807512:                 r0 = true;
807513:                 return r0;
807514: case 69:
807515:                 r0 = global;
807516:                 r2 = r0.console;
807517:                 r1 = r2.log;
807518:                 r0 = 'Rork app detected. Using RevenueCat in Preview API Mode.';
807519:                 r0 = r1.bind(r2)(r0);
807520:                 r0 = true;
807521:                 return r0;
807522: case 96:
807523:                 r0 = global;
807524:                 r2 = r0.console;
807525:                 r1 = r2.log;
807526:                 r0 = 'Expo Go app detected. Using RevenueCat in Browser Mode.';
807527:                 r0 = r1.bind(r2)(r0);
807528:                 r0 = true;
807529:                 return r0;
807530:             }
```

### feature 枚举表（额度 feature）

```js
1482719:         var _closure1_slot24 = r0;
1482720:         r0 = {'AI_READING': 'ai_reading', 'CUSTOM_SCENE': 'custom_scene', 'DICTIONARY_LOOKUP': 'dictionary_lookup', 'WORD_LIST_IMPORT': 'word_list_import', 'WORD_LIST_IMPORT_AI': 'word_list_import_ai', 'DICTIONARY_ANALYSIS': 'dictionary_analysis', 'DICTIONARY_TRANSLATE': 'dictionary_translate', 'TEXT_TRANSLATE': 'text_translate', 'TEXT_TRANSLATE_EXPLAIN': 'text_translate_explain', 'SYLLABLE_GAME': 'syllable_game', 'MEMORY_GAME': 'memory_game', 'CONSONANT_2048': 'consonant_2048', 'WORD_PAIR_GAME': 'word_pair_game', 'WORD_TRIPLE_GAME': 'word_triple_game', 'WORDLE_GAME': 'wordle_game', 'CROSSWORD_GAME': 'crossword_game', 'SYLLABLE_GAME_REVIVE': 'syllable_game_revive', 'MEMORY_GAME_REVIVE': 'memory_game_revive', 'CONSONANT_2048_REVIVE': 'consonant_2048_revive', 'WORD_PAIR_GAME_REVIVE': 'word_pair_game_revive', 'WORD_TRIPLE_GAME_REVIVE': 'word_triple_game_revive', 'WORDLE_GAME_REVIVE': 'wordle_game_revive', 'CROSSWORD_GAME_REVIVE': 'crossword_game_revive', 'SYLLABLE_GAME_INFINITE': 'syllable_game_infinite', 'MEMORY_GAME_INFINITE': 'memory_game_infinite', 'WORD_PAIR_GAME_INFINITE': 'word_pair_game_infinite', 'GAME_PEEK': 'game_peek', 'STUDY_EXPLAIN': 'study_explain', 'AI_TUTOR': 'ai_tutor', 'AI_READING_ASSIST': 'ai_reading_assist', 'AI_READING_GENERATE': 'ai_reading_generate', 'AI_CONVERSATION': 'ai_conversation', 'SPEECH_EVALUATE': 'speech_evaluate', 'TALK_TIME_TURN': 'talk_time_turn', 'DAILY_WORD_LIMIT': 'daily_word_limit', 'CAP_SNAP_AI': 'cap_snap_ai', 'CAP_ENRICH': 'cap_enrich', 'VOCAB_BOOK_ADD': 'vocab_book_add', 'WORD_LIST_GENERATE': 'word_list_generate', 'TTS_SYNTH': 'tts_synth', 'LISTEN_SECONDS': 'listen_seconds'};
1482721:         var _closure1_slot25 = r0;
1482722:         r0 = undefined;
```

---

## M1


### i18n 导航命名（modules 命名佐证）：dictionary/cap/statistics/leaderboard/wordLibrary…

```js
701987:         r0 = {'search': '查词', 'translate': '翻译', 'wordlists': '词书'};
701988:         r1['dictionaryTabs'] = r0;
```

---

## M2


### 词书「已知」= suspend：knownToggleFor 用 suspendedAt 判定

```js
2109707:                     _fun75395: for(var _fun75395_ip = 0; ; ) switch(_fun75395_ip) {
2109708: case 0:
2109709:                         r3 = a0;
2109710:                         var _closure3_slot0 = r3;
2109711:                         r1 = _closure2_slot59;
2109712:                         r6 = null;
2109713:                         r0 = null;
2109714:                         if(!r1) { _fun75395_ip = 95; continue _fun75395 }
2109715: case 23:
2109716:                         r1 = {};
2109717:                         r7 = r3.progress;
2109718:                         r8 = r7 == r6;
2109719:                         r5 = undefined;
2109720:                         if(r8) { _fun75395_ip = 46; continue _fun75395 }
2109721: case 40:
2109722:                         r5 = r7.suspendedAt;
2109723: case 46:
2109724:                         r5 = r5 != r6;
2109725:                         r1['manual'] = r5;
2109726:                         r5 = _closure2_slot55;
2109727:                         r4 = r5.has;
2109728:                         r3 = r3.globalWordId;
```

```js
2106469:                                 var _closure5_slot0 = r6;
2106470: case 24: // try_start_0
2106471:                                 r3 = _closure1_slot43;
2106472:                                 r5 = r3.suspendWord;
2106473:                                 r3 = r1;
2106474:                                 r3 = r5.bind(r6)(r3);
2106475:                                 SaveGenerator(address=49);
2106476: case 47:
2106477:                                 return r3;
2106478: case 49:
```

```js
2106588:                                 _closure5_slot0 = r6;
2106589: case 66: // try_start_0
2106590:                                 r6 = _closure1_slot43;
2106591:                                 r8 = r6.unsuspendWord;
2106592:                                 r7 = _closure3_slot0;
2106593:                                 r6 = {};
2106594:                                 r9 = true;
2106595:                                 r6['undo'] = r9;
2106596:                                 r6 = r8.bind(r1)(r7, r6);
2106597:                                 SaveGenerator(address=102);
```