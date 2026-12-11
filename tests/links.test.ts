import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findInstagramUrl, mailto, phoneHref, projectLinkLabel, roleHref } from '../src/lib/links.ts';

test('phoneHref keeps digits and plus', () => assert.equal(phoneHref('+380 63 730 23 05'), 'tel:+380637302305'));

test('mailto encodes the subject', () => {
  assert.equal(mailto('a@b.ua', 'Хочу стати волонтером'), 'mailto:a@b.ua?subject=' + encodeURIComponent('Хочу стати волонтером'));
  assert.equal(mailto('a@b.ua'), 'mailto:a@b.ua');
});

test('findInstagramUrl is undefined without an instagram link', () => {
  assert.equal(findInstagramUrl([{ icon: 'facebook', url: 'https://f' }]), undefined);
  assert.equal(findInstagramUrl([{ icon: 'instagram' }]), undefined);
  assert.equal(findInstagramUrl([{ icon: 'instagram', url: 'https://i' }]), 'https://i');
});

test('roleHref', () => {
  const ctx = { email: 'a@b.ua', instagram: 'https://i' };
  assert.equal(roleHref({ action: 'support' }, ctx), '#support');
  assert.equal(roleHref({ action: 'instagram' }, { email: 'a@b.ua' }), undefined);
  assert.equal(roleHref({ action: 'link' }, ctx), undefined);
  assert.equal(roleHref({ action: 'link', url: 'https://x' }, ctx), 'https://x');
  assert.equal(roleHref({ action: 'email', emailSubject: 'Тема' }, ctx), mailto('a@b.ua', 'Тема'));
});

test('projectLinkLabel', () => {
  assert.equal(projectLinkLabel({ kind: 'instagram' }), 'Instagram');
  assert.equal(projectLinkLabel({ kind: 'facebook', label: 'Facebook фестивалю' }), 'Facebook фестивалю');
  assert.equal(projectLinkLabel({ kind: 'other', label: 'Сайт' }), 'Сайт');
  assert.equal(projectLinkLabel({ kind: 'other' }), 'Посилання');
});
