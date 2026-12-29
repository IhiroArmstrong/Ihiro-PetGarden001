/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Route-specific replies for loneliness and tiredness. Never used by safety or generic routes. */
import { CONFIDE_ROUTE } from '../confide/confideRoutes.js';

const data = {
  "lonely": [
    {
      "id": "LONELY-01",
      "kind": "hold",
      "zh": "孤独的感觉是空落落的。你写下的这份孤独，我收到了。",
      "en": "Loneliness can feel like an empty space. I have taken in what you wrote about feeling lonely.",
      "ja": "寂しさを言葉にしてくれて、ありがとう。その寂しさを、ここで受け取りました。"
    },
    {
      "id": "LONELY-02",
      "kind": "hold",
      "zh": "一个人感到孤单时，心里会有些难熬。这份孤单，可以先留在这里。",
      "en": "Feeling alone can be difficult, even on an ordinary day. This loneliness can stay here in words.",
      "ja": "いつもと変わらない日にも、孤独はつらく感じられます。ひとりで感じてきた寂しさを受け取りました。"
    },
    {
      "id": "LONELY-03",
      "kind": "hold",
      "zh": "谢谢你说出这份寂寞。寂寞不用解释清楚，也可以留在这里。",
      "en": "Thank you for sharing how lonely you feel. This loneliness doesn't need any explanation here.",
      "ja": "寂しさを打ち明けてくれて、ありがとう。うまく説明できなくても、この寂しさをここに置けます。"
    }
  ],
  "tired": [
    {
      "id": "TIRED-01",
      "kind": "invite_sit",
      "zh": "疲惫的感觉，我收到了。你愿意的话，可以坐一会儿；不坐也可以。",
      "en": "I've taken in your tiredness. If you'd like, you can sit for a moment, or not.",
      "ja": "疲れている気持ちを受け取りました。よければ少し座れますし、座らなくても構いません。"
    },
    {
      "id": "TIRED-02",
      "kind": "hold",
      "zh": "累的时候，身体和心里都沉沉的。这份疲惫，可以先留在这里。",
      "en": "Being tired can make everything feel heavy. This weariness can stay here for now.",
      "ja": "疲れていると、体も心も重く感じられます。その疲れを、ここに置いておけます。"
    },
    {
      "id": "TIRED-03",
      "kind": "hold",
      "zh": "谢谢你写下这份累。感到疲惫的时候，不必马上整理好什么。",
      "en": "Thank you for telling me you're tired. You don't need to sort anything out while you're tired.",
      "ja": "疲れを伝えてくれて、ありがとう。疲れている今は、何かをすぐに整えなくても大丈夫です。"
    }
  ]
};

export const NOTICING_EMOTION_FIXED_LINES = Object.freeze({
  [CONFIDE_ROUTE.LONELY]: Object.freeze(data.lonely.map((row) => Object.freeze(row))),
  [CONFIDE_ROUTE.TIRED]: Object.freeze(data.tired.map((row) => Object.freeze(row)))
});

/** @param {string} route */
export function emotionFixedLinesForRoute(route) {
  if (route === CONFIDE_ROUTE.LONELY) return NOTICING_EMOTION_FIXED_LINES[CONFIDE_ROUTE.LONELY];
  if (route === CONFIDE_ROUTE.TIRED) return NOTICING_EMOTION_FIXED_LINES[CONFIDE_ROUTE.TIRED];
  return null;
}
