import { expect,it } from "vitest";
import type { VoleiMember } from "./domain";
import { defaultMemberFilters,matchesMemberFilters,selectMembers } from "./member-list";

const member = (change: Partial<VoleiMember> = {}) => ({ id: "1",name: "Ana de Sá",phone: "+5561999991111",is_active: true,blocked: false,is_core: false,membership_status: "approved",birth_date: "1995-01-01",student_weekdays: [],requested_student_weekdays: null,student_class_time: null,preferred_weekdays: [],...change }) as VoleiMember;
it("distinguishes class days from preferred game days and composes both filters",() => {
  const person = member({ student_weekdays: [2],student_class_time: "18:00",preferred_weekdays: [3] });
  expect(matchesMemberFilters(person,{ ...defaultMemberFilters,classDay: "2",preferredDay: "3" },"")).toBe(true);
  expect(matchesMemberFilters(person,{ ...defaultMemberFilters,classDay: "3" },"")).toBe(false);
  expect(matchesMemberFilters(person,{ ...defaultMemberFilters,preferredDay: "2" },"")).toBe(false);
});
it("keeps approved and declared classes separate when changing a class or waiting for review",() => {
  const changing = member({ student_weekdays: [2],student_class_time: "18:00",requested_student_weekdays: [3] });
  for (const classDay of ["2","3"]) expect(matchesMemberFilters(changing,{ ...defaultMemberFilters,classDay },"")).toBe(true);
  expect(matchesMemberFilters(changing,{ ...defaultMemberFilters,classDay: "3",classStatus: "pending" },"")).toBe(true);
  expect(matchesMemberFilters(changing,{ ...defaultMemberFilters,classDay: "2",classStatus: "pending" },"")).toBe(false);
  expect(matchesMemberFilters(changing,{ ...defaultMemberFilters,classStatus: "validated" },"")).toBe(false);
  const old = member({ student_weekdays: [0] });
  expect(matchesMemberFilters(old,{ ...defaultMemberFilters,classStatus: "pending",classDay: "0" },"")).toBe(true);
});
it("finds non-students without treating a pending declaration as validated",() => {
  expect(matchesMemberFilters(member(),{ ...defaultMemberFilters,classStatus: "none" },"")).toBe(true);
  const pending = member({ requested_student_weekdays: [2] });
  expect(matchesMemberFilters(pending,{ ...defaultMemberFilters,classStatus: "none" },"")).toBe(false);
  expect(matchesMemberFilters(pending,{ ...defaultMemberFilters,classStatus: "validated" },"")).toBe(false);
  expect(matchesMemberFilters(member({ requested_student_weekdays: [] }),{ ...defaultMemberFilters,classStatus: "pending" },"")).toBe(true);
});
it("retains accent/phone search, group filters and stable sorting without mutating the source",() => {
  const list = [member({ id: "2",name: "Bruno",phone: null }),member()];
  expect(selectMembers(list,defaultMemberFilters,"ana de sa","name","asc").map(person => person.id)).toEqual(["1"]);
  expect(selectMembers(list,defaultMemberFilters,"99999-1111","phone","asc").map(person => person.id)).toEqual(["1"]);
  expect(selectMembers(list,defaultMemberFilters,"","phone","desc").map(person => person.id)).toEqual(["1","2"]);
  expect(selectMembers(list,{ ...defaultMemberFilters,group: "pending" },"","name","asc")).toHaveLength(0);
  expect(list.map(person => person.id)).toEqual(["2","1"]);
});
it("sorts skill levels numerically while keeping unevaluated members last in either direction", () => {
  const people = [member({ id: "1",skill_level: null }),member({ id: "2",skill_level: 2 }),member({ id: "3",skill_level: 5 })];
  expect(selectMembers(people,defaultMemberFilters,"","level","asc").map(person => person.id)).toEqual(["2","3","1"]);
  expect(selectMembers(people,defaultMemberFilters,"","level","desc").map(person => person.id)).toEqual(["3","2","1"]);
});
