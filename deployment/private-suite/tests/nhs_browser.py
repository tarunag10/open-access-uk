#!/usr/bin/env python3
"""Browser regression for a running local private release (fictional data only)."""
import json, os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None, headless=True, args=['--no-sandbox'])
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto('http://127.0.0.1:18747/')
    page.evaluate("""() => localStorage.setItem('open-access-uk:nhs-complaints-tracker:complaints', JSON.stringify([
      {id:'legacy',patientName:'Legacy patient',trustName:'Legacy hospital',stage:'formal',sentDate:'2026-01-01',notes:'retain',createdAt:'2026-01-01T00:00:00Z'}]))""")
    page.reload()
    assert 'No response target recorded' in page.locator('#complaint-list').inner_text()
    page.get_by_role('button', name='View', exact=True).first.click()
    assert 'Not confirmed' in page.locator('#detail-content').inner_text()
    editor = page.locator('#detail-content form')
    editor.locator('[name=receiptDate]').fill('2026-12-24')
    editor.locator('[name=responseTarget]').fill('2027-01-20')
    editor.locator('[name=reminderDate]').fill('2027-01-08')
    editor.get_by_role('button', name='Save dates').click()
    assert '2026-12-31' in page.locator('#detail-content').inner_text()
    tracker = page.evaluate("JSON.parse(localStorage.getItem('open-access-uk:nhs-complaints-tracker:complaints'))")
    assert tracker[0]['id'] == 'legacy' and tracker[0]['sentDate'] == '2026-01-01'
    assert tracker[0]['receiptDate'] == '2026-12-24' and tracker[0]['reminderDate'] == '2027-01-08'
    page.evaluate('window.importAttack = false')
    bad = [{'id':'bad','patientName':'Bad','stage':'<img src=x onerror=window.importAttack=true>'}]
    page.locator('#importJson').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':json.dumps(bad).encode()})
    page.wait_for_function("document.querySelector('#form-status').textContent.includes('Could not import')")
    injected_id = 'record" onmouseover="window.importAttack=true'
    valid = [{'id':injected_id,'patientName':'Safe','trustName':'Safe','stage':'formal','sentDate':'<img src=x onerror=window.importAttack=true>','createdAt':'2026-01-01'}]
    page.locator('#importJson').set_input_files({'name':'valid.json','mimeType':'application/json','buffer':json.dumps(valid).encode()})
    page.wait_for_function("document.querySelector('#form-status').textContent.includes('Imported 1')")
    button = page.locator('#complaint-list button[data-action=view]').filter(has_text='View').last
    assert button.get_attribute('data-id') == injected_id
    assert button.get_attribute('onmouseover') is None
    assert not page.evaluate('window.importAttack')
    page.get_by_role('button', name='Export JSON').click()
    page.goto('http://127.0.0.1:18743/')
    old = [{'id':'old', 'templateId':'nhs-complaint','name':'Old complaint','startDate':'2026-01-01', 'createdAt':'2026-01-01', 'cascade':[{'name':'Trust Response','deadline':'2026-03-01','description':'25 working days'}]}]
    page.evaluate("data => localStorage.setItem('open-access-uk:deadline-cascade:cascades', JSON.stringify(data))", old)
    page.reload()
    assert 'Earlier calculated dates were withdrawn' in page.locator('#cascade-list').inner_text()
    assert '2026-03-01' not in page.locator('#cascade-list').inner_text()
    with page.expect_download() as info:
        page.get_by_role('button', name='Export JSON').click()
    saved = json.loads(open(info.value.path()).read())
    assert saved[0]['legacyCascade'] == old[0]['cascade']
    assert saved[0]['cascade'][0]['kind'] == 'recorded-event'
    page.get_by_role('button', name='Export ICS').click()
    assert 'No dated reminders' in page.locator('#form-status').inner_text()
    page.get_by_role('button', name='View', exact=True).first.click()
    editor = page.locator('#cascade-timeline form')
    editor.locator('[name=formalReceived]').fill('2026-12-24')
    editor.locator('[name=responseTarget]').fill('2027-02-01')
    editor.get_by_role('button', name='Save event dates').click()
    assert '31 December 2026' in page.locator('#cascade-timeline').inner_text()
    stored = page.evaluate("JSON.parse(localStorage.getItem('open-access-uk:deadline-cascade:cascades'))")
    assert stored[0]['legacyCascade'] == old[0]['cascade']
    assert stored[0]['events']['formalReceived'] == '2026-12-24'
    with page.expect_download() as download:
        page.get_by_role('button', name='Export ICS').click()
    ics = open(download.value.path()).read()
    assert '20261231' in ics and '20260201' not in ics and 'BEGIN:VEVENT' in ics
    for template, name, fields, expected in [
        ('foi-complaint', 'FOI browser check', {'received':'2026-12-24'}, '26 January 2027'),
        ('housing-repair', 'Housing browser check', {'stage1Received':'2026-06-01','stage1Acknowledged':'2026-06-03'}, '17 June 2026'),
        ('benefits-appeal', 'Benefits browser check', {'decisionDate':'2028-01-31','noticeDate':'2028-02-29'}, '29 March 2028'),
        ('parking-appeal', 'Parking browser check', {'noticeDate':'2026-02-01','reminder':'2026-02-10'}, '10 February 2026'),
    ]:
        page.locator('#template').select_option(template)
        page.locator('#startDate').fill('2026-01-01')
        page.locator('#cascadeName').fill(name)
        page.locator('#cascade-form button[type=submit]').click()
        page.locator('#cascade-list article').filter(has_text=name).get_by_role('button', name='View').click()
        editor = page.locator('#cascade-timeline form')
        for key, value in fields.items(): editor.locator(f'[name={key}]').fill(value)
        editor.get_by_role('button', name='Save event dates').click()
        assert expected in page.locator('#cascade-timeline').inner_text(), page.locator('#cascade-timeline').inner_text()
    assert not errors, errors
    browser.close()
    print('PASS: private browser legacy tracker, editing, bank holidays, cascade migration, JSON and ICS')
