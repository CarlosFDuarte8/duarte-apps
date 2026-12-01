// Isolated PostgREST fixture: the real Next pages render against this server.
// No production credentials or database writes are used.
import { createServer } from "node:http";
import { createHash } from "node:crypto";

const id = "11111111-1111-4111-8111-111111111111";
const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const member = {
  id: "22222222-2222-4222-8222-222222222222", name: "Participante com nome e sobrenome muito compridos para testar no celular",
  phone: "+5561999999999", is_active: true, blocked: false, is_core: true,
  membership_status: "approved", birth_date: "1995-01-01", photo_path: null,
  emergency_name: "Contato de emergência", emergency_phone: "+5561988888888", emergency_relationship: "Familiar",
  token: "a".repeat(64), points: 0, skill_level: 3, created_at: `${date}T10:00:00Z`,
  student_weekdays: [], preferred_weekdays: [], preferred_dates: [], unavailable_dates: [],
  requested_student_weekdays: null, student_class_time: null, requested_student_class_time: null, participation_reviewed_at: `${date}T10:00:00Z`,
};
const event = {
  id, date, title: "Vôlei da galera — encontro com título comprido para testar a responsividade",
  start_time: "20:00", location: "Ginásio com endereço e nome muito compridos para testar a quebra de linhas",
  notes: "Traga água e chegue com antecedência.", closed: false, max_teams: 3, allow_minors: true, allow_guests: true,
  calendar_enabled: false, directions_enabled: false, directions_url: null,
  registration_deadline: `${date}T23:59:00-03:00`, guests_open_at: null, presence_closed_at: null,
  volei_attendance: ["confirmado", "confirmado", "reservado", "espera"].map((status, i) => ({
    member_id: i === 0 ? member.id : `member-${i}`, status, registered_at: `${date}T10:0${i}:00Z`, queue_order: i,
    volei_members: { name: i === 0 ? member.name : `Participante ${i}`, is_core: i === 0, birth_date: "1995-01-01" },
  })), volei_guests: [],
};
const guest = {
  id: "33333333-3333-4333-8333-333333333333", event_id: id, member_id: member.id,
  name: "Convidado de teste com nome comprido", status: "espera", profile_token: "b".repeat(64),
  registered_at: `${date}T10:05:00Z`, queue_order: 1, phone: "+5561988888888", birth_date: "1998-01-01",
  photo_path: null, skill_level: 3, emergency_name: "Contato", emergency_phone: "+5561977777777", emergency_relationship: "Familiar",
  volei_members: { id: member.id, name: member.name }, volei_events: { id, date, title: event.title, closed: false, presence_closed_at: null },
};
const groupSettings = { id: true, whatsapp_invite_url: null };
const originalMember = structuredClone(member);
const originalEvent = structuredClone(event);
let eventCreationScenario = null;
let eventCreationWrites = [];
let organizationTemplates = [];
let organizationResponses = [];
let organizationAudit = [];
let birthScenario = false;
let usabilityScenario = false;
let deviceBinding = null;
let pendingApproval = false;
let noGame = false;
let noGuest = false;
let failEvents = false;
let participationScenario = false;
let joinAllowed = false;
const registrationPhotos = new Map();
let accessScenario = null;
let accessProfiles = [];
let staffAccess = [];
let noticesScenario = null;
let notices = [];
let noticeRead = false;
let guardianReview = { guardian_presented: false,declaration_received: false };
let memberListScenario = false;
let courtScenario = null;
let courtRows = [];
let courtGuests = [];
let courtSession = { version: 0, state: null };
let courtWrites = [];
let courtFailureKey = null;
let memberListFailNext = false;
let memberLevelWrites = [];
let guestMembersScenario = false;
let guestLinks = [];
let promotedMembers = [];
let guestMemberWrites = [];
let failGuestMember = false;
const originalGuest = structuredClone(guest);
let memberEditorScenario = false;
let editorDeleted = false;
let editorFailNext = false;
let editorWrites = [];
let editorPointLog = [];
let editorGuardian = { guardian_presented: false,declaration_received: false };
const memberListRows = [
  { ...originalMember,name: "Ana Turma Validada",student_weekdays: [2],student_class_time: "18:00",preferred_weekdays: [3] },
  { ...originalMember,id: "66666666-6666-4666-8666-666666666666",name: "Bruno Turma Quarta",phone: "+5561999992222",student_weekdays: [3],student_class_time: "17:00",preferred_weekdays: [2] },
  { ...originalMember,id: "77777777-7777-4777-8777-777777777777",name: "Carla Turma Pendente",phone: "+5561999993333",requested_student_weekdays: [2],requested_student_class_time: "18:00" },
  { ...originalMember,id: "88888888-8888-4888-8888-888888888888",name: "Daniel Sem Turma",phone: "+5561999994444",preferred_weekdays: [2] },
];
const originalMemberListRows = structuredClone(memberListRows);
const staffUser = { id: "77777777-7777-4777-8777-777777777777",email: "helper@example.test",aud: "authenticated",role: "authenticated",created_at: `${date}T00:00:00Z`,app_metadata: {},user_metadata: {} };
const accessCandidate = { id: "66666666-6666-4666-8666-666666666666",name: "Novo membro pendente",membership_status: "pending",is_active: false,blocked: false,points: 0,token: "" };
function readBody(request, done) {
  let body = "";
  request.on("data", chunk => { body += chunk; });
  request.on("end", () => done(JSON.parse(body || "{}")));
}
const complaint = {
  id: "55555555-5555-4555-8555-555555555555", reporter_id: member.id, reporter_name: member.name,
  target_type: "guest", target_member_id: null, target_guest_id: guest.id, target_name: guest.name,
  sponsor_name: member.name, event_id: id, event_date: date, title: "Relato de teste para validar o layout",
  description: "Descrição fictícia para validar a apresentação do atendimento privado.", status: "open",
  read_at: `${date}T10:00:00Z`, admin_note: "", resolved_at: null, created_at: `${date}T10:00:00Z`, updated_at: `${date}T10:00:00Z`,
};
createServer((request, response) => {
  const url = new URL(request.url, "http://127.0.0.1:3101");
  function json(data, status=200) {
    response.writeHead(status,{ "Content-Type": "application/json","Content-Range": Array.isArray(data) ? `0-${Math.max(0,data.length-1)}/${data.length}` : "*/*" });
    response.end(JSON.stringify(data));
  }
  if (url.pathname === "/__test__/court") {
    if (request.method === "GET") { json({ session: courtSession, writes: courtWrites, members: courtRows, guests: courtGuests }); return; }
    readBody(request, input => {
      if(input.failKey) { courtFailureKey=input.failKey; json({}); return; }
      courtScenario=input.reset ? null : input; courtWrites=[]; courtFailureKey=null; courtSession={ version: 0,state: null };
      Object.assign(event,structuredClone(originalEvent));
      if(courtScenario) {
        courtRows=Array.from({ length: 20 },(_,index)=>({ ...structuredClone(originalMember),id: `cccccccc-cccc-4ccc-8ccc-${String(index).padStart(12,"0")}`,name: index===0 ? "Ana de Albuquerque Nome Extenso para Conferir a Quadra" : `Pessoa ${String(index+1).padStart(2,"0")}`,skill_level: index%5+1 }));
        courtGuests=[{ ...structuredClone(originalGuest),member_id: courtRows[0].id,status: "confirmado" },{ ...structuredClone(originalGuest),id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",member_id: courtRows[1].id,name: "Convidado aguardando",status: "espera" }];
        event.volei_attendance=courtRows.map((person,index)=>({ member_id: person.id,status: index<17 ? "confirmado" : "espera",checked_in_at: null,registered_at: `${date}T10:00:00Z`,volei_members: person }));
        event.volei_guests=courtGuests;
        if(input.closed) event.presence_closed_at=`${date}T23:00:00Z`;
      }
      json({});
    }); return;
  }
  if(courtScenario) {
    if(url.pathname === "/rest/v1/rpc/volei_access_context" && courtScenario.helper) { json({ owner: false,permissions: ["court.manage"],profileName: "Quadra",name: "Auxiliar" });return; }
    if(url.pathname === "/rest/v1/rpc/is_volei_admin" && courtScenario.helper) { json(false);return; }
    if(url.pathname === "/rest/v1/rpc/volei_management_members") { json(courtRows.map(({ id,name,is_active,blocked,membership_status,skill_level })=>({ id,name,is_active,blocked,membership_status,skill_level })));return; }
    if(url.pathname === "/rest/v1/rpc/volei_management_event") { json({ event,attendance: event.volei_attendance,guests: courtGuests,court: courtSession.state ? courtSession : null });return; }
    if(url.pathname === "/rest/v1/volei_members") {
      if(request.method === "PATCH") { readBody(request,input=>{ const row=courtRows.find(row=>`eq.${row.id}`===url.searchParams.get("id")); if(row)Object.assign(row,input);json(null); });return; }
      json(url.searchParams.get("membership_status")==="eq.pending" ? [] : courtRows);return;
    }
    if(url.pathname === "/rest/v1/volei_guests") {
      if(request.method === "PATCH") { readBody(request,input=>{ const row=courtGuests.find(row=>`eq.${row.id}`===url.searchParams.get("id")); if(row)Object.assign(row,input);json(null); });return; }
      json(courtGuests);return;
    }
    if(url.pathname === "/rest/v1/volei_events") {
      if(request.method === "PATCH") { readBody(request,input=>{ Object.assign(event,input);json([event]); });return; }
      json([event]);return;
    }
    if(url.pathname === "/rest/v1/volei_court_sessions") { json(courtSession.state ? [courtSession] : []);return; }
    if(url.pathname === "/rest/v1/rpc/volei_save_court") {
      readBody(request,input=>{
        if(input.p_version!==courtSession.version) { json({ code: "P0001",message: "A quadra foi atualizada em outro acesso." },400);return; }
        const newcomers=input.p_state.arrivals.filter(person=>!person.departedAt && !courtSession.state?.arrivals.some(old=>old.key===person.key && !old.departedAt));
        if(newcomers.some(person=>person.key===courtFailureKey)) { courtFailureKey=null;json({ code: "P0001",message: "Pendência simulada: confira a liberação com a organização." },400);return; }
        if(event.presence_closed_at) { json({ code: "P0001",message: "A chamada já foi concluída." },400);return; }
        courtSession={ version: courtSession.version+1,state: input.p_state };courtWrites.push(structuredClone(input));
        for(const arrival of input.p_state.arrivals) {
          const found=arrival.key.startsWith("m:") ? event.volei_attendance.find(row=>row.member_id===arrival.key.slice(2)) : courtGuests.find(row=>row.id===arrival.key.slice(2));
          if(found)found.checked_in_at ??=arrival.arrivedAt;
        }
        json(courtSession.version);
      });return;
    }
  }
  if (url.pathname === "/__test__/guest-members") {
    if (request.method === "GET") { json({ links: guestLinks,members: [member,...promotedMembers],writes: guestMemberWrites,guest }); return; }
    readBody(request,input => {
      if (input.failNext) { failGuestMember=true; json({}); return; }
      guestMembersScenario=!input.reset; guestLinks=[]; promotedMembers=[]; guestMemberWrites=[]; failGuestMember=false;
      Object.assign(member,structuredClone(originalMember)); Object.assign(guest,structuredClone(originalGuest));
      if (input.invite) guest.status="nao_vai";
      if (input.incomplete) { guest.birth_date=null; guest.phone=null; }
      json({});
    }); return;
  }
  if (url.pathname === "/rest/v1/volei_guest_member_links") { json(guestLinks); return; }
  if (guestMembersScenario) {
    if (url.pathname === "/rest/v1/volei_members" && request.method === "GET") {
      const rows=[member,...promotedMembers]; const personId=url.searchParams.get("id");
      json(personId ? rows.filter(row=>`eq.${row.id}`===personId) : rows); return;
    }
    if (url.pathname === "/rest/v1/volei_guests") { json([guest]); return; }
    if (url.pathname === "/rest/v1/rpc/volei_guest_member_names") {
      readBody(request,input => json(input.p_name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()==="joao de sa" ? [{ name: "João de Sá" }] : [])); return;
    }
    if (url.pathname === "/rest/v1/rpc/volei_add_phone_guest") {
      readBody(request,input=>{ guestMemberWrites.push(input); json({ code: "P0001",message: "Já existe um cadastro de membro: João de Sá. Essa pessoa deve confirmar presença pelo próprio acesso." },400); }); return;
    }
    if (url.pathname === "/rest/v1/rpc/volei_link_guest_member") {
      readBody(request,input=>{
        guestMemberWrites.push(input);
        if(failGuestMember){ failGuestMember=false; json({ code: "P0001",message: "Falha simulada. Confira o cadastro e tente novamente." },400); return; }
        let target=[member,...promotedMembers].find(row=>row.id===input.p_member);
        if (!target) { target={ ...structuredClone(originalMember),id: "99999999-9999-4999-8999-999999999999",name: input.p_name,phone: input.p_phone,birth_date: input.p_birth_date,device_secret_hash: null }; promotedMembers.push(target); }
        guestLinks=[{ guest_id: guest.id,member_id: target.id,guest_name: guest.name,guest_phone: guest.phone,volei_members: { name: target.name } }];
        json({ memberId: target.id,photoPath: null });
      }); return;
    }
  }
  if (url.pathname === "/__test__/member-editor") {
    if (request.method === "GET") { json({ member,writes: editorWrites,log: editorPointLog,guardian: editorGuardian }); return; }
    readBody(request,input => {
      if (input.failNext) { editorFailNext = true; json({}); return; }
      memberEditorScenario = !input.reset; editorDeleted = false; editorFailNext = false; editorWrites = [];
      Object.assign(member,structuredClone(originalMember));
      if (!input.reset) Object.assign(member,{ name: "Ana Teste",birth_date: input.minor ? "2010-01-01" : "1995-01-01",membership_status: input.pending ? "pending" : "approved",is_active: !input.pending,points: 2,requested_student_weekdays: [2],requested_student_class_time: "18:00:00" });
      editorPointLog = [{ id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",delta: 2,reason: "Ajuste inicial",created_at: `${date}T10:00:00Z` }];
      editorGuardian = { guardian_presented: false,declaration_received: false }; json({});
    }); return;
  }
  if (memberEditorScenario) {
    const rpc = url.pathname.replace("/rest/v1/rpc/","");
    if (url.pathname === "/rest/v1/volei_members" && request.method === "GET") { json(editorDeleted ? [] : [member]); return; }
    if (url.pathname === "/rest/v1/volei_guardian_reviews") { json([{ member_id: member.id,...editorGuardian }]); return; }
    if (url.pathname === "/rest/v1/volei_point_log") { json(editorPointLog); return; }
    const mutation = url.pathname === "/rest/v1/volei_members" && ["PATCH","DELETE"].includes(request.method) || ["volei_adjust_points","volei_save_student_class","volei_save_guardian_review"].includes(rpc);
    if (mutation) {
      readBody(request,input => {
        editorWrites.push({ method: request.method,path: url.pathname,input });
        if (editorFailNext) { editorFailNext=false; json({ code: "P0001",message: "Falha simulada. Tente novamente." },400); return; }
        if (rpc === "volei_adjust_points") {
          member.points+=input.p_delta;
          editorPointLog.unshift({ id: `${String(editorPointLog.length+1).padStart(8,"0")}-aaaa-4aaa-8aaa-aaaaaaaaaaaa`,delta: input.p_delta,reason: input.p_reason,created_at: new Date().toISOString() });
        } else if (rpc === "volei_save_student_class") Object.assign(member,{ student_weekdays: input.p_days,student_class_time: input.p_class_time,requested_student_weekdays: null,requested_student_class_time: null });
        else if (rpc === "volei_save_guardian_review") editorGuardian={ guardian_presented: input.p_guardian,declaration_received: input.p_declaration };
        else if (request.method === "DELETE") editorDeleted=true;
        else Object.assign(member,input);
        json(request.method === "PATCH" ? [member] : null);
      }); return;
    }
  }
  if (url.pathname === "/__test__/member-list") {
    if(request.method === "GET") { json({ members: memberListRows,writes: memberLevelWrites }); return; }
    readBody(request,input => {
      if(input.failNext) { memberListFailNext=true; json({}); return; }
      memberListScenario = !input.reset; memberListFailNext=false; memberLevelWrites=[];
      memberListRows.splice(0,memberListRows.length,...structuredClone(originalMemberListRows));
      if(input.layout) {
        memberListRows.push(...Array.from({ length: 41 },(_,index)=>({ ...structuredClone(originalMember),
          id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(index).padStart(12,"0")}`,
          name: `Membro de Teste ${String(index+1).padStart(2,"0")}`,
          birth_date: index%3===0 ? null : "2000-02-01",skill_level: index%5+1,is_core: index%4===0,
        })));
        memberListRows[0].name="Ana Maria de Albuquerque e Silva Nome Extenso para Conferir o Layout";
        memberListRows[0].birth_date="2010-02-01";
        memberListRows[1].birth_date=null;
        memberListRows[2].birth_date="2099-01-01";
        memberListRows[3].birth_date="2026-02-30";
        memberListRows[3].membership_status="pending";
      }
      if(input.pendingSkills) { memberListRows.forEach(row=>{ row.skill_level=null; }); memberListRows[3].is_active=false; }
      json({});
    }); return;
  }
  if (memberListScenario && url.pathname === "/rest/v1/volei_members") {
    if(request.method === "POST") { readBody(request,input=>{
      const created={ ...structuredClone(originalMember),...input,id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" };
      memberListRows.push(created); memberLevelWrites.push({ operation: "create",...input }); json([created]);
    }); return; }
    if(request.method === "PATCH") { readBody(request,input=>{
      if(memberListFailNext) { memberListFailNext=false; json({ code: "P0001",message: "Falha simulada" },400); return; }
      const row=memberListRows.find(row=>`eq.${row.id}`===url.searchParams.get("id"));
      if(row) { Object.assign(row,input); memberLevelWrites.push({ memberId: row.id,...input }); } json(null);
    }); return; }
    json(memberListRows); return;
  }
  if (url.pathname === "/__test__/notices" && request.method === "POST") {
    readBody(request,input => {
      noticesScenario = input.reset ? null : input;
      Object.assign(member,structuredClone(originalMember)); Object.assign(event,structuredClone(originalEvent));
      notices = input.reset ? [] : [{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",title: "Orientação aos menores",body: "Procure a organização ao chegar para conversar sobre o responsável e a declaração.",audience: input.audience ?? "minors",mode: input.mode ?? "inform",status: "published",starts_on: date,ends_on: null,document_url: null,print_at_game: true,revision: 1 }];
      noticeRead = false; guardianReview = { guardian_presented: false,declaration_received: false };
      deviceBinding = createHash("sha256").update("a".repeat(64)).digest("hex");
      if (!input.reset) {
        member.birth_date = input.adult ? "1995-01-01" : "2010-01-01";
        event.volei_attendance[0].status = input.status ?? "nao_vai";
        event.volei_attendance[0].volei_members.birth_date = member.birth_date;
      }
      json({});
    }); return;
  }
  if (noticesScenario) {
    const rpc = url.pathname.replace("/rest/v1/rpc/","");
    const published = notices.filter(notice => notice.status === "published");
    if (rpc === "volei_public_notices") { json(published.filter(notice => ["all","minors"].includes(notice.audience))); return; }
    if (url.pathname === "/rest/v1/volei_notices") { json(notices); return; }
    if (url.pathname === "/rest/v1/volei_notice_recipients") { json(notices.flatMap(notice => [...(notice.member_ids ?? []).map(member_id => ({ notice_id: notice.id,member_id,guest_id: null })),...(notice.guest_ids ?? []).map(guest_id => ({ notice_id: notice.id,member_id: null,guest_id }))])); return; }
    if (rpc === "volei_notice_recipient_options") { json([{ id: member.id,name: member.name,kind: "member",detail: "Cadastro ativo" },{ id: guest.id,name: guest.name,kind: "guest",detail: date }]); return; }
    if (rpc === "volei_guest_notice_context") {
      readBody(request,input => json(input.p_token === guest.profile_token ? { name: guest.name,notices: published.filter(notice => ["all","guests"].includes(notice.audience) || notice.guest_ids?.includes(guest.id)),issue: null } : null)); return;
    }
    if (url.pathname === "/rest/v1/volei_guardian_reviews") { json([{ member_id: member.id,...guardianReview }]); return; }
    if (rpc === "volei_notice_context") {
      const matching = published.filter(notice => ["all","members"].includes(notice.audience) || notice.audience === "minors" && !noticesScenario.adult || notice.audience === "selected" && notice.member_ids?.includes(member.id));
      const needsClearance = matching.some(notice => notice.mode === "clearance") && !(guardianReview.guardian_presented && guardianReview.declaration_received);
      json({ notices: matching.map(notice => ({ ...notice,acknowledged: noticeRead })),issue: needsClearance ? "Procure a organização: responsável e declaração ainda precisam ser conferidos." : !noticeRead && matching.some(notice => notice.mode !== "inform") ? "Leia os avisos e confirme sua ciência antes de se inscrever neste encontro." : null }); return;
    }
    if (rpc === "volei_acknowledge_notice") { noticeRead = true; json(null); return; }
    if (rpc === "volei_save_guardian_review") { readBody(request,input => { guardianReview = { guardian_presented: input.p_guardian,declaration_received: input.p_declaration }; json(null); }); return; }
    if (rpc === "volei_save_notice") {
      readBody(request,input => {
        const notice = { ...input.p_notice,id: input.p_notice.id ?? "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",revision: input.p_notice.id ? input.p_notice.revision+1 : 1 };
        notices = [...notices.filter(row => row.id !== notice.id),notice]; noticeRead = false; json(notice.id);
      }); return;
    }
  }
  if (url.pathname === "/__test__/access" && request.method === "POST") {
    readBody(request,input => {
      accessScenario = input.reset ? null : input;
      accessProfiles = [{ id: "88888888-8888-4888-8888-888888888888",name: "Portaria",permissions: ["gate.print"],active: true }];
      staffAccess = [];
      Object.assign(accessCandidate,{ membership_status: "pending",is_active: false });
      json({});
    }); return;
  }
  if (accessScenario) {
    const rpc = url.pathname.replace("/rest/v1/rpc/","");
    const safeMember = { id: member.id,name: "Auxiliar de teste",points: 0,is_active: true,blocked: false,membership_status: "approved",token: "",skill_level: 3 };
    if (url.pathname === "/auth/v1/user") { json(staffUser); return; }
    if (url.pathname === "/auth/v1/verify") {
      const now = Math.floor(Date.now()/1000);
      const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
      const access = `${encode({ alg: "HS256",typ: "JWT" })}.${encode({ sub: staffUser.id,role: "authenticated",exp: now+86400,iat: now })}.fixture`;
      json({ access_token: access,refresh_token: "fixture",expires_in: 86400,token_type: "bearer",user: staffUser }); return;
    }
    if (url.pathname === "/auth/v1/admin/generate_link") { json({ ...staffUser,user: staffUser,hashed_token: "c".repeat(64),verification_type: "invite",action_link: "http://fixture.invalid" }); return; }
    if (url.pathname === "/rest/v1/users") { json(accessScenario.owner ? [{ id: staffUser.id,role: "admin" }] : []); return; }
    if (rpc === "is_volei_admin") { json(!!accessScenario.owner); return; }
    if (rpc === "volei_access_context") { json(accessScenario.owner ? { owner: true,permissions: [] } : { owner: false,name: safeMember.name,profileName: "Perfil de teste",permissions: accessScenario.permissions ?? [] }); return; }
    if (url.pathname === "/rest/v1/volei_access_profiles") { json(accessProfiles); return; }
    if (rpc === "volei_list_staff_access") { json(staffAccess); return; }
    if (rpc === "volei_save_access_profile") {
      readBody(request,input => {
        const updated = { id: input.p_id ?? "99999999-9999-4999-8999-999999999999",name: input.p_name,permissions: input.p_permissions,active: input.p_active };
        accessProfiles = [...accessProfiles.filter(profile => profile.id !== updated.id),updated]; json(updated.id);
      }); return;
    }
    if (rpc === "volei_check_staff_assignment") { json(null); return; }
    if (rpc === "volei_save_staff_access") {
      readBody(request,input => {
        const profile = accessProfiles.find(profile => profile.id === input.p_profile);
        staffAccess = [{ member_id: input.p_member,user_id: staffUser.id,profile_id: input.p_profile,name: member.name,profileName: profile.name,email: input.p_email,active: true }]; json(staffUser.id);
      }); return;
    }
    if (rpc === "volei_revoke_staff_access") { staffAccess.forEach(access => { access.active = false; }); json(null); return; }
    if (rpc === "volei_management_members") { json([safeMember,accessCandidate]); return; }
    if (rpc === "volei_manage_member_status") {
      readBody(request,input => {
        if (input.p_action === "approve") Object.assign(accessCandidate,{ membership_status: "approved",is_active: true });
        if (input.p_action === "deactivate") accessCandidate.is_active = false;
        json(null);
      }); return;
    }
    if (rpc === "volei_management_events") { json([{ event,confirmed: 2,waiting: 1,guestsWaiting: 0,reserved: 0 }]); return; }
    if (rpc === "volei_management_event") { json({ event,attendance: [{ member_id: member.id,status: "confirmado",registered_at: `${date}T10:00:00Z`,checked_in_at: null }],guests: [],court: null }); return; }
  }
  if (url.pathname.startsWith("/storage/v1/object/volei-profiles/") && request.method === "POST") {
    const path = url.pathname.slice("/storage/v1/object/volei-profiles/".length);
    const chunks = [];
    request.on("data", chunk => chunks.push(chunk));
    request.on("end", () => {
      registrationPhotos.set(path, Buffer.concat(chunks));
      response.writeHead(200, { "Content-Type": "application/json" }); response.end(JSON.stringify({ Key: `volei-profiles/${path}` }));
    });
    return;
  }
  if (url.pathname === "/storage/v1/object/sign/volei-profiles" && request.method === "POST") {
    readBody(request, input => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(input.paths.map(path => ({ path, signedURL: `/object/sign/volei-profiles/${path}?token=fixture`, error: null }))));
    });
    return;
  }
  if (url.pathname.startsWith("/storage/v1/object/sign/volei-profiles/")) {
    const photo = registrationPhotos.get(url.pathname.slice("/storage/v1/object/sign/volei-profiles/".length));
    response.writeHead(photo ? 200 : 404, { "Content-Type": "image/webp" }); response.end(photo); return;
  }
  if (url.pathname === "/__test__/organization") {
    if (request.method === "GET") { json({templates:organizationTemplates,responses:organizationResponses,event});return; }
    readBody(request,input=>{
      organizationTemplates=[];organizationResponses=[];organizationAudit=[];event.reconfirm_requested_at=null;
      if(input.completed) { event.presence_closed_at=new Date().toISOString();event.volei_attendance[0].checked_in_at=new Date().toISOString(); }
      if(input.audit) organizationAudit=[{id:1,event_id:id,event_date:date,actor_name:"Auxiliar de teste",action:"attendance.status",participant_name:member.name,details:{before:"espera",after:"confirmado"},created_at:new Date().toISOString()}];
      json({});
    });return;
  }
  if (url.pathname === "/rest/v1/volei_event_templates") {
    if(request.method === "POST") { readBody(request,input=>{const template={id:"99999999-9999-4999-8999-999999999999",...input};organizationTemplates.push(template);json(template);});return; }
    if(request.method === "DELETE") {organizationTemplates=organizationTemplates.filter(item=>`eq.${item.id}`!==url.searchParams.get("id"));json(null);return;}
    json(organizationTemplates);return;
  }
  if (url.pathname === "/rest/v1/volei_event_responses") { json(organizationResponses.filter(row=>!url.searchParams.has("member_id") || `eq.${row.member_id}`===url.searchParams.get("member_id")));return; }
  if (url.pathname === "/rest/v1/volei_event_audit") {json(organizationAudit);return;}
  if (url.pathname === "/rest/v1/rpc/volei_closure_summary") {json({running:!!courtSession.state?.live?.startedAt,round:courtSession.state?.round ?? 0});return;}
  if (url.pathname === "/rest/v1/rpc/volei_request_reconfirmation") { readBody(request,()=>{event.reconfirm_requested_at ??=new Date().toISOString();json(null);});return; }
  if (url.pathname === "/rest/v1/rpc/volei_save_own_event_response") {
    readBody(request,input=>{organizationResponses=[{event_id:input.p_event,member_id:member.id,departure_time:input.p_departure,reconfirmed_at:input.p_reconfirm ? new Date().toISOString() : organizationResponses[0]?.reconfirmed_at ?? null}];json(null);});return;
  }
  if (url.pathname === "/__test__/event-creation") {
    if (request.method === "GET") { response.writeHead(200, { "Content-Type": "application/json" }); response.end(JSON.stringify({ writes: eventCreationWrites, event })); return; }
    readBody(request, input => { eventCreationScenario = input.reset ? null : {}; eventCreationWrites = []; response.writeHead(200, { "Content-Type": "application/json" }); response.end("{}"); }); return;
  }
  if (eventCreationScenario && url.pathname === "/rest/v1/rpc/volei_create_events") {
    readBody(request, input => {
      eventCreationWrites.push(input);
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ created: input.p_dates.length, skipped: 0, confirmed: input.p_dates.length * input.p_member_ids.length }));
    }); return;
  }
  if (url.pathname === "/__test__/participation" && request.method === "POST") {
    readBody(request, input => {
      Object.assign(member, structuredClone(originalMember));
      Object.assign(event, structuredClone(originalEvent));
      participationScenario = !input.reset;
      event.allow_minors = input.allowMinors ?? true;
      birthScenario = false; usabilityScenario = false;
      deviceBinding = createHash("sha256").update("a".repeat(64)).digest("hex");
      joinAllowed = !!input.joinAllowed;
      if (!input.reset) {
        const shifted = new Date(`${date}T12:00:00Z`);
        shifted.setUTCDate(shifted.getUTCDate() + (input.daysAhead ?? 2));
        event.date = shifted.toISOString().slice(0, 10);
        event.registration_deadline = `${event.date}T23:59:00-03:00`;
        event.volei_attendance[0].status = input.status ?? "nao_vai";
        member.birth_date = input.birthDate === undefined ? "1995-01-01" : input.birthDate;
        if (input.legacy) member.phone = null;
        member.participation_reviewed_at = input.reviewed === false ? null : originalMember.participation_reviewed_at;
        member.student_weekdays = input.student ? [input.wrongDay ? (shifted.getUTCDay() + 1) % 7 : shifted.getUTCDay()] : [];
        member.student_class_time = input.student ? input.classTime ?? "18:00:00" : null;
        Object.assign(event.volei_attendance[0].volei_members, { birth_date: member.birth_date, student_weekdays: member.student_weekdays, student_class_time: member.student_class_time });
      }
      response.writeHead(200, { "Content-Type": "application/json" }); response.end("{}");
    });
    return;
  }
  if (participationScenario && url.pathname === "/rest/v1/rpc/volei_review_and_join") {
    readBody(request, input => {
      member.birth_date = input.p_birth_date;
      member.participation_reviewed_at = new Date().toISOString();
      member.requested_student_weekdays = input.p_days.length ? input.p_days : null;
      member.requested_student_class_time = input.p_class_time;
      member.student_weekdays = []; member.student_class_time = null;
      if (joinAllowed) event.volei_attendance[0].status = "confirmado";
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ joined: joinAllowed, message: joinAllowed ? "Dados atualizados e presença confirmada." : "Dados atualizados. Aguarde a abertura das inscrições." }));
    });
    return;
  }
  // Test controls exist only in this standalone loopback fixture.
  if (url.pathname === "/__test__/usability" && request.method === "POST") {
    readBody(request, input => {
      Object.assign(member, structuredClone(originalMember));
      Object.assign(event, structuredClone(originalEvent));
      usabilityScenario = !input.reset;
      participationScenario = false;
      pendingApproval = !!input.pendingApproval;
      noGame = !!input.noGame;
      noGuest = !!input.noGuest;
      event.allow_guests = input.allowGuests ?? true;
      event.guests_open_at = input.guestsOpenAt ?? null;
      failEvents = !!input.failEvents;
      birthScenario = false;
      deviceBinding = input.bound === false ? null : createHash("sha256").update("a".repeat(64)).digest("hex");
      if (input.status) event.volei_attendance[0].status = input.status;
      if (input.closed) event.closed = true;
      event.calendar_enabled = input.calendarEnabled ?? false;
      event.directions_enabled = input.directionsEnabled ?? false;
      event.directions_url = input.directionsURL ?? null;
      if (input.membershipStatus) member.membership_status = input.membershipStatus;
      if (input.status === "espera") { event.volei_guests = [structuredClone(guest)]; }
        if (input.guestScenario) { event.volei_guests = [structuredClone(guest)]; }
      if (input.listScenario) {
        event.volei_attendance[0].checked_in_at = `${date}T18:00:00Z`;
        event.volei_guests = [{ ...structuredClone(guest), status: "confirmado", checked_in_at: null }];
      }
      if (input.finalized) { event.presence_closed_at = `${date}T23:00:00Z`; event.closed = true; }
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end("{}");
    });
    return;
  }
  if (usabilityScenario && url.pathname === "/rest/v1/rpc/volei_admin_release_guest") {
    readBody(request, () => {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ code: "P0001", message: "O convidado só pode jogar após a saída de um membro registrada na quadra." }));
    });
    return;
  }
  if (usabilityScenario && url.pathname === "/rest/v1/rpc/volei_phone_identify") {
    readBody(request, input => {
      let result = null;
      let error = false;
      if (input.p_phone === member.phone) {
        if (deviceBinding && deviceBinding !== input.p_secret_hash) error = true;
        else { deviceBinding = input.p_secret_hash; result = member.id; }
      }
      response.writeHead(error ? 400 : 200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(error ? { code: "P0001", message: "Este cadastro está vinculado a outro aparelho. Peça a liberação ao responsável." } : result));
    });
    return;
  }
  if (usabilityScenario && url.pathname === "/rest/v1/rpc/volei_admin_register_player") {
    readBody(request, input => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ id: member.id, name: input.p_name, status: "confirmado" }));
    });
    return;
  }
  if (url.pathname === "/__test__/birth-date" && request.method === "POST") {
    readBody(request, input => {
      Object.assign(member, originalMember);
      birthScenario = !input.reset;
      participationScenario = false;
      usabilityScenario = false;
      noGame = !!input.noGame;
      if (birthScenario) {
        member.birth_date = input.birthDate ?? null;
        member.participation_reviewed_at = member.birth_date ? originalMember.participation_reviewed_at : null;
        member.is_core = false;
        if (input.legacy) member.phone = null;
      }
      deviceBinding = input.isNew ? null : createHash("sha256").update("a".repeat(64)).digest("hex");
      event.volei_attendance[0].status = input.participating || input.reset ? "confirmado" : "nao_vai";
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end("{}");
    });
    return;
  }
  if (birthScenario && ["volei_register_membership_photo", "volei_register_member_profile", "volei_register_participation_profile", "volei_review_and_join", "volei_phone_manage_profile", "volei_respond_profile"].some(name => url.pathname === `/rest/v1/rpc/${name}`)) {
    readBody(request, input => {
      if (input.p_birth_date) member.birth_date = input.p_birth_date;
      const withPhoto = url.pathname.endsWith("volei_register_membership_photo");
      const registration = withPhoto || url.pathname.endsWith("volei_register_member_profile") || url.pathname.endsWith("volei_register_participation_profile");
      member.participation_reviewed_at = new Date().toISOString();
      if (registration) {
        Object.assign(member, { name: input.p_name, phone: input.p_phone, membership_status: "pending" });
        deviceBinding = input.p_secret_hash;
        member.photo_path = input.p_photo_path ?? null;
        member.requested_student_weekdays = input.p_days?.length ? input.p_days : null;
        member.requested_student_class_time = input.p_class_time;
      } else {
        event.volei_attendance[0].status = input.p_action === "cancel" || ["nao_vai", "limpar"].includes(input.p_status) ? "nao_vai" : "confirmado";
      }
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(withPhoto ? { id: member.id,photo_saved: true } : registration ? member.id : url.pathname.endsWith("volei_review_and_join") ? { joined: true, message: "Dados atualizados e presença confirmada." } : null));
    });
    return;
  }
  if (url.pathname === "/rest/v1/volei_group_settings" && request.method === "PATCH") {
    if (!request.headers.authorization?.startsWith("Bearer ey")) {
      response.writeHead(403, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ code: "42501", message: "Fixture admin session required" }));
      return;
    }
    let body = "";
    request.on("data", chunk => { body += chunk; });
    request.on("end", () => {
      const input = JSON.parse(body);
      groupSettings.whatsapp_invite_url = input.whatsapp_invite_url;
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify([groupSettings]));
    });
    return;
  }
  if (url.pathname === "/rest/v1/volei_events" && request.method === "PATCH") {
    if (!request.headers.authorization?.startsWith("Bearer ey")) {
      response.writeHead(403, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ code: "42501", message: "Fixture admin session required" }));
    } else readBody(request, input => {
      Object.assign(event, input);
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify([event]));
    });
    return;
  }
  if (url.pathname === "/rest/v1/volei_events" && failEvents) {
    response.writeHead(503, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ code: "fixture_failure", message: "Temporary fixture outage" }));
    return;
  }
  let result;
  if (url.pathname === "/auth/v1/user") result = {
    id: "44444444-4444-4444-8444-444444444444", email: "admin@example.test",
    aud: "authenticated", role: "authenticated", created_at: `${date}T00:00:00Z`, app_metadata: {}, user_metadata: {},
  };
  else if (url.pathname === "/rest/v1/users") result = [{ id: "44444444-4444-4444-8444-444444444444", role: "admin" }];
  else if (url.pathname === "/rest/v1/rpc/is_volei_admin") result = true;
  else if (url.pathname === "/rest/v1/rpc/volei_access_context") result = { owner: true,permissions: [] };
  else if (url.pathname === "/rest/v1/volei_group_settings") result = [groupSettings];
  else if (url.pathname.startsWith("/rest/v1/rpc/")) result = null;
  else if (url.pathname === "/rest/v1/volei_events") {
    const dates = url.searchParams.getAll("date");
    result = noGame || dates.some(filter => filter.startsWith("gte.") && event.date < filter.slice(4) || filter.startsWith("lte.") && event.date > filter.slice(4)) ? [] : [event];
  } else if (url.pathname === "/rest/v1/volei_members") {
    const binding = url.searchParams.get("device_secret_hash");
    const pending = pendingApproval ? [{ ...member, id: "66666666-6666-4666-8666-666666666666", name: "Cadastro aguardando aprovação", membership_status: "pending" }] : [];
    result = url.searchParams.get("membership_status") === "eq.pending" ? pending : (birthScenario || usabilityScenario || participationScenario) && binding && binding !== `eq.${deviceBinding}` ? [] : binding || url.searchParams.has("token") ? [member] : [member, ...pending];
  }
  else if (url.pathname === "/rest/v1/volei_attendance") result = event.volei_attendance.filter(row => !url.searchParams.has("member_id") || `eq.${row.member_id}` === url.searchParams.get("member_id"));
  else if (url.pathname === "/rest/v1/volei_complaints") result = [complaint];
  else if (["volei_court_sessions", "volei_guest_blocks", "volei_point_log", "volei_point_logs", "volei_complaint_updates", "volei_guardian_reviews"].some(table => url.pathname === `/rest/v1/${table}`)) result = [];
  else if (url.pathname === "/rest/v1/volei_guests") result = noGuest ? [] : [{ ...guest, volei_events: { ...guest.volei_events, allow_guests: event.allow_guests } }];
  else {
    response.writeHead(404, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ message: `Unexpected fixture request: ${url.pathname}` }));
    return;
  }
  response.writeHead(200, { "Content-Type": "application/json", "Content-Range": Array.isArray(result) ? `0-${Math.max(0, result.length - 1)}/${result.length}` : "*/*" });
  response.end(JSON.stringify(result));
}).listen(3101, "127.0.0.1");
