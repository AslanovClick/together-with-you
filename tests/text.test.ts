import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rich, splitMission } from '../src/lib/text.ts';

test('rich bolds marked phrases', () => {
  assert.equal(rich('Курс **«Кейс-менеджмент»**, 100 годин'), 'Курс <strong>«Кейс-менеджмент»</strong>, 100 годин');
});

test('rich escapes html', () => {
  assert.equal(rich('<script>alert(1)</script> & "лапки"'), '&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;лапки&quot;');
  assert.equal(rich('**<b>жирний</b>**'), '<strong>&lt;b&gt;жирний&lt;/b&gt;</strong>');
});

test('rich drops markdown escapes and line breaks', () => {
  assert.equal(rich('Пункт 1\\. з \\*зірочкою\\* і \\_підкресленням\\_\nдалі '), 'Пункт 1. з *зірочкою* і _підкресленням_ далі');
});

test('splitMission keeps the highlighted phrase and the last word', () => {
  assert.deepEqual(splitMission('Активізуємо **спільноту небайдужих людей**, які втілюють зміни у громаді й країні.'), {
    before: 'Активізуємо',
    mark: 'спільноту небайдужих людей',
    after: ', які втілюють зміни у громаді й',
    last: 'країні.',
  });
});

test('splitMission without highlight', () => {
  assert.deepEqual(splitMission('Просто текст без виділення'), { before: 'Просто текст без', mark: '', after: '', last: 'виділення' });
});

test('splitMission with everything highlighted', () => {
  assert.deepEqual(splitMission('**Усе виділено**'), { before: '', mark: 'Усе виділено', after: '', last: '' });
});

test('splitMission keeps text after a second bold phrase', () => {
  assert.deepEqual(splitMission('Ми **будуємо** громаду і **разом** ростемо далі'), {
    before: 'Ми',
    mark: 'будуємо',
    after: ' громаду і разом ростемо',
    last: 'далі',
  });
});

test('rich decodes entities the editor may save instead of escaping them twice', () => {
  assert.equal(rich('A&amp;B&nbsp;C &lt;b&gt;'), 'A&amp;B\u00a0C &lt;b&gt;');
});
