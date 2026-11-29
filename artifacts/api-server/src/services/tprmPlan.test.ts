import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCustomQuestions, entitlementsOf, hasFeature, parseCustomQuestions, resolveTprmPlan, vendorLimitOf } from "./tprmPlan";

test("abonelik kaydından paket: aktif değilse ücretsiz, eski ücretli paketler Başlangıç", () => {
  assert.equal(resolveTprmPlan("tprm_kurumsal", "inactive"), "free");
  assert.equal(resolveTprmPlan("tprm_profesyonel", "active"), "tprm_profesyonel");
  assert.equal(resolveTprmPlan("tprm_kurumsal", "trial"), "tprm_kurumsal");
  assert.equal(resolveTprmPlan("pro", "active"), "tprm_baslangic");
  assert.equal(resolveTprmPlan(null, "active"), "free");
});

test("tedarikçi limitleri fiyat sayfasıyla aynı", () => {
  assert.equal(vendorLimitOf("free"), 5);
  assert.equal(vendorLimitOf("tprm_baslangic"), 25);
  assert.equal(vendorLimitOf("tprm_profesyonel"), 100);
  assert.equal(vendorLimitOf("tprm_kurumsal"), 300);
});

test("özellik matrisi: üst paket alt paketin her şeyini içerir", () => {
  assert.equal(hasFeature("free", "questionnaire"), false);
  assert.equal(hasFeature("tprm_baslangic", "questionnaire"), true);
  assert.equal(hasFeature("tprm_baslangic", "remediation"), false);
  assert.equal(hasFeature("tprm_profesyonel", "remediation"), true);
  assert.equal(hasFeature("tprm_profesyonel", "customQuestions"), false);
  assert.equal(hasFeature("tprm_kurumsal", "customQuestions"), true);
  const pro = entitlementsOf("tprm_profesyonel").features;
  for (const [f, on] of Object.entries(entitlementsOf("tprm_baslangic").features)) {
    if (on) assert.equal(pro[f as keyof typeof pro], true, f);
  }
  assert.deepEqual([entitlementsOf("tprm_baslangic").notifyLimit, entitlementsOf("tprm_profesyonel").notifyLimit], [2, 10]);
});

test("özel sorular: metni aynı kalan soru kimliğini korur, yeni soru yeni kimlik alır", () => {
  const first = buildCustomQuestions(["Soru A", "Soru B"], []);
  assert.ok(first.ok);
  assert.deepEqual(first.value.map((q) => q.id), [1000, 1001]);
  const second = buildCustomQuestions(["Soru B", "Soru C"], first.value);
  assert.ok(second.ok);
  assert.deepEqual(second.value.map((q) => [q.id, q.text]), [[1001, "Soru B"], [1002, "Soru C"]]);
  assert.equal(buildCustomQuestions(["x", "X"], []).ok, false);
  assert.equal(buildCustomQuestions(Array.from({ length: 16 }, (_, i) => `q${i}`), []).ok, false);
  assert.deepEqual(parseCustomQuestions([{ id: 5, text: "standart kimlik" }, { id: 1003, text: " geçerli " }, null]).map((q) => q.id), [1003]);
});
