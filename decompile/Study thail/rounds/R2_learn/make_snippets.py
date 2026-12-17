#!/usr/bin/env python3
"""Generate evidence snippet files for R2_learn."""
import os
JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
OUT = '/var/minis/workspace/StudyThai/decomp/R2_learn/snippets'
os.makedirs(OUT, exist_ok=True)
lines = open(JS, encoding='utf-8', errors='replace').read().split('\n')

SNIPS = [
 ('01_learnFlow_module_createLearnFlow_advance_2032330.txt', 2032330, 2033000,
  'learnFlow 纯状态机模块（module 8857）：randomInt/sample/withTestBlock/advance + createLearnFlow/learnFlowIntroducedCount/completeLearnStudy/markLearnStudyKnown/unmarkLearnStudyKnown/completeLearnTest'),
 ('02_StudySessionScreenInner_fetchSession_url_2024020.txt', 2024020, 2024260,
  'query 构造（questionType/wordListId/mode/locale + settingsQuery）+ fetchSession → GET /api/study/session/v3'),
 ('03_applyLoaded_2024377.txt', 2024377, 2024531,
  'applyLoaded：learn 模式过滤无 questionMeta/wordEntry 的题 → createLearnFlow(questionIds)'),
 ('04_handleAnswer_to_handleLearnAnswer_2026188.txt', 2026188, 2026516,
  'handleAnswer(isCorrect)：learn 模式转交 handleLearnAnswer；review 模式逐题 POST /api/study/session'),
 ('05_syncLearnGraduation_slot114_2026573.txt', 2026573, 2027000,
  'syncLearnGraduation：POST /api/study/session（毕业/记住 记录）+ 403 错误码分支（额度/会话过期/义项不可用）'),
 ('06_handleLearnAnswer_advanceLearn_2027082.txt', 2027060, 2027215,
  'handleLearnAnswer(仅 test 步) + advanceLearn（切换 current、清答案、重置计时）'),
 ('07_handleLearnKnown_2027548.txt', 2027548, 2027640,
  'handleLearnKnown（认识）：useMarkKnownConfirm 确认 → markLearnStudyKnown → advanceLearn；restore=unmarkLearnStudyKnown'),
 ('08_handleLearnTestDone_2027640.txt', 2027640, 2027770,
  'handleLearnTestDone：test 步判分 → syncLearnGraduation + completeLearnTest → advanceLearn'),
 ('09_handleLearnStudyDone_2030795.txt', 2030795, 2030820,
  'handleLearnStudyDone：study 步“下一词”→ completeLearnStudy → advanceLearn'),
 ('10_LearnCompleteView_call_2031330.txt', 2031320, 2031445,
  '完成页接线：learnedCount/pendingCount/quotaBlocked/onLearnMore → restartSession'),
 ('11_study_suspend_api_1984944.txt', 1984944, 1985130,
  '挂起 API：PUT/DELETE/GET /api/study/suspended-words/{id}、POST {action:suspend|undo}'),
 ('12_daily_usage_hook_949649.txt', 949649, 949694,
  'useDailyWordUsage：GET /api/study/daily-usage'),
 ('13_daily_usage_shape_950060.txt', 950060, 950130,
  'daily-usage 响应字段 used/limit/remaining/canStudy/isPro/learnedToday（缺省 30/30/true/false/0）'),
 ('14_LearnQuotaLines_1405325.txt', 1405325, 1405383,
  'LearnQuotaLines({usage, notice}) 渲染“今日新词”一行'),
 ('15_mastery_isMastered_masteryLevelOf_1984883.txt', 1984883, 1984900,
  'isMastered：suspendedAt!=null 或 mastery>=80；masteryLevelOf 阈值 20/50/80 另见 2077208'),
 ('16_learned_endpoint_1982069.txt', 1982069, 1982104,
  'GET /api/study/learned?filter=&page=&limit=（已学单词列表）'),
 ('17_gradeAnswer_createDrillScore_2050151.txt', 2050140, 2050260,
  'gradeAnswer(a0,a1)=a0.answerId===a1；createDrillScore；summarizeDrill'),
 ('18_learnCardKey_isLearnWordListBlocked_2023640.txt', 2023640, 2023750,
  'learnCardKey(meta)= wordId 或 wordId:senseKey；isLearnWordListBlocked'),
]
for fn, s, e, desc in SNIPS:
    with open(os.path.join(OUT, fn), 'w', encoding='utf-8') as f:
        f.write('# %s\n# decompiled.js lines %d-%d\n# %s\n\n' % (fn[:-4], s, e, desc))
        for i in range(s, e + 1):
            f.write('%d: %s\n' % (i, lines[i - 1]))
    print('wrote', fn, e - s + 1, 'lines')
