import test from 'node:test';
import assert from 'node:assert/strict';
import {validTopicEntry} from '../study-prep/topic-bank.js';

test('topic index validates paths, stable IDs, cycle and suggested topics', () => {
    const row = {id:'a'.repeat(24),cycle:'lc',level:'higher',subject:'mathematics',
        year:2024,key:'Q5A',paper:'lc/maths/2024/paper-higher-level-ev.pdf',topics:['Algebra']};
    assert.ok(validTopicEntry(row));
    for (const patch of [{id:'../test'},{key:'<script>'},{year:1},{topics:[]},
        {topics:[null]},{paper:'https://example.test/x.pdf'},{cycle:'other'}]) {
        assert.ok(!validTopicEntry({...row,...patch}));
    }
});
