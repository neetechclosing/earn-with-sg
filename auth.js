
let sgAuthMode = "signup";
function openAuth(){
 document.getElementById("sgAuthModal").style.display="flex";
 document.getElementById("sgAuthMessage").textContent="";
}
function closeAuth(){
 document.getElementById("sgAuthModal").style.display="none";
}
function switchSGAuth(){
 sgAuthMode=sgAuthMode==="signup"?"login":"signup";
 document.getElementById("sgAuthTitle").textContent=sgAuthMode==="signup"?"Create Account":"Welcome Back";
 document.getElementById("sgAuthSubmit").textContent=sgAuthMode==="signup"?"Create Account":"Login";
 document.getElementById("sgName").style.display=sgAuthMode==="signup"?"block":"none";
 document.getElementById("sgAuthSwitch").textContent=sgAuthMode==="signup"?"Already have an account? Login":"New here? Create Account";
 document.getElementById("sgAuthMessage").textContent="";
}
async function handleSGAuth(event){
 event.preventDefault();
 const msg=document.getElementById("sgAuthMessage");
 const btn=document.getElementById("sgAuthSubmit");
 btn.disabled=true;
 msg.textContent="Please wait...";
 try{
  const email=document.getElementById("sgEmail").value.trim();
  const password=document.getElementById("sgPassword").value;
  let result;
  if(sgAuthMode==="signup"){
   const name=document.getElementById("sgName").value.trim();
   result=await SG_SUPABASE.auth.signUp({email,password,options:{data:{full_name:name}}});
   if(result.error) throw result.error;
   msg.textContent=result.data.session?"Account created. You are logged in.":"Account created! Check your email to confirm your address.";
  }else{
   result=await SG_SUPABASE.auth.signInWithPassword({email,password});
   if(result.error) throw result.error;
   msg.textContent="Login successful!";
  }
 }catch(e){
  msg.textContent="Error: "+e.message;
 }finally{
  btn.disabled=false;
 }
}



// SG_DATABASE_ROLE_DASHBOARD
let sgDashboardRequest = 0;

async function sgShowDashboard(session) {
  if (!session || !session.user) return;

  const requestId = ++sgDashboardRequest;
  const user = session.user;
  const email = (user.email || "").toLowerCase();

  let role = "member";
  let profileName = "";

  try {
    const { data, error } = await SG_SUPABASE
      .from("profiles")
      .select("role, full_name")
      .eq("id", user.id)
      .maybeSingle();

    if (error) throw error;
    if (data) {
      role = data.role === "admin" ? "admin" : "member";
      profileName = data.full_name || "";
    }
  } catch (error) {
    console.error("Admin role verification failed:", error.message);
  }

  if (requestId !== sgDashboardRequest) return;

  const name = profileName ||
    user.user_metadata?.full_name ||
    email.split("@")[0] ||
    "Member";

  const isAdmin = role === "admin";

  document.getElementById("sgDashName").textContent = name;
  document.getElementById("sgDashEmail").textContent = email;
  document.getElementById("sgAccountType").textContent =
    isAdmin ? "Administrator account" : "Member account";

  document.getElementById("sgAdminPanel").style.display =
    isAdmin ? "block" : "none";

  document.getElementById("sgAdminTaskManager").style.display =
    isAdmin ? "block" : "none";

  void sgLoadMemberTasks();
  document.getElementById("sgAdminReview").style.display = isAdmin ? "block" : "none";
  void sgLoadWallet();
  void sgLoadMySubmissions();
  if (isAdmin) void sgLoadSubmissions();

  document.getElementById("sgAuthModal").style.display = "none";
  document.getElementById("sgDashboard").style.display = "block";
}

async function sgLogout() {
  const { error } = await SG_SUPABASE.auth.signOut();

  if (error) {
    alert("Logout failed: " + error.message);
    return;
  }

  sgDashboardRequest++;
  document.getElementById("sgDashboard").style.display = "none";
  document.getElementById("sgAuthModal").style.display = "none";
}

SG_SUPABASE.auth.onAuthStateChange((event, session) => {
  if (session) {
    setTimeout(() => { void sgShowDashboard(session); }, 0);
  } else if (event === "SIGNED_OUT") {
    sgDashboardRequest++;
    document.getElementById("sgDashboard").style.display = "none";
  }
});

SG_SUPABASE.auth.getSession().then(({ data, error }) => {
  if (error) {
    console.error("Session check failed:", error.message);
    return;
  }
  if (data.session) void sgShowDashboard(data.session);
});

// SG_READ_ONLY_USER_MANAGEMENT
async function sgLoadUsers() {
  const message = document.getElementById("sgUsersMessage");
  const table = document.getElementById("sgUsersTable");
  const count = document.getElementById("sgUserCount");

  message.textContent = "Verifying administrator permissions...";
  table.replaceChildren();

  try {
    const { data: sessionData, error: sessionError } =
      await SG_SUPABASE.auth.getSession();

    if (sessionError) throw sessionError;

    const user = sessionData.session?.user;
    if (!user) throw new Error("Please log in again.");

    const { data: profile, error: roleError } = await SG_SUPABASE
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (roleError) throw roleError;
    if (!profile || profile.role !== "admin") {
      throw new Error("Administrator permission denied.");
    }

    message.textContent = "Loading registered members...";

    const { data: users, error } = await SG_SUPABASE
      .from("profiles")
      .select("full_name, email, role, created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    count.textContent = "Members: " + users.length;

    for (const user of users) {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid #263b35";

      const values = [
        user.full_name || "Not provided",
        user.email || "Not available",
        user.role || "member",
        user.created_at
          ? new Date(user.created_at).toLocaleDateString()
          : "Unknown"
      ];

      for (const value of values) {
        const td = document.createElement("td");
        td.style.padding = "12px 8px";
        td.textContent = value;
        tr.appendChild(td);
      }

      table.appendChild(tr);
    }

    message.textContent = users.length
      ? "Member records loaded securely."
      : "No registered members found.";

  } catch (error) {
    count.textContent = "Members: unavailable";
    message.textContent = "Could not load users: " + error.message;
    console.error("User Management:", error);
  }
}

// SG_GOOGLE_LOGIN
async function sgGoogleLogin() {
  const msg = document.getElementById("sgAuthMessage");
  msg.textContent = "Connecting to Google...";

  try {
    const { error } = await SG_SUPABASE.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + '/earn-with-sg/'
      }
    });

    if (error) throw error;
  } catch (error) {
    msg.textContent = "Google login error: " + error.message;
  }
}


// SG_TASK_MANAGER
async function sgVerifyTaskAdmin() {
  const { data: sessionData, error: sessionError } =
    await SG_SUPABASE.auth.getSession();

  if (sessionError) throw sessionError;
  const user = sessionData.session?.user;
  if (!user) throw new Error("Please log in again.");

  const { data: profile, error } = await SG_SUPABASE
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (profile?.role !== "admin") {
    throw new Error("Administrator permission denied.");
  }

  return user;
}

async function sgCreateTask(event) {
  event.preventDefault();

  const message = document.getElementById("sgTaskMessage");
  const button = document.getElementById("sgTaskSubmit");
  button.disabled = true;
  message.textContent = "Saving task...";

  try {
    const user = await sgVerifyTaskAdmin();
    const title = document.getElementById("sgTaskTitle").value.trim();
    const description = document.getElementById("sgTaskDescription").value.trim();
    const reward = Number(document.getElementById("sgTaskReward").value);

    if (!title || !description || !Number.isFinite(reward) || reward <= 0) {
      throw new Error("Enter a valid title, description and reward.");
    }

    const { error } = await SG_SUPABASE.from("tasks").insert({
      title,
      description,
      reward,
      status: "active",
      created_by: user.id
    });

    if (error) throw error;

    document.getElementById("sgTaskForm").reset();
    message.textContent = "Task created successfully.";
    await sgLoadTasks();

  } catch (error) {
    message.textContent = "Could not create task: " + error.message;
  } finally {
    button.disabled = false;
  }
}

async function sgLoadMemberTasks() {
  const list = document.getElementById("sgMemberTaskList");
  if (!list) return;

  list.textContent = "Loading available tasks...";

  try {
    const { data: tasks, error } = await SG_SUPABASE
      .from("tasks")
      .select("id,title,description,reward")
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (error) throw error;

    list.replaceChildren();

    if (!tasks || tasks.length === 0) {
      list.textContent = "No active tasks are available right now.";
      return;
    }

    for (const task of tasks) {
      const card = document.createElement("div");
      card.style.cssText = "padding:12px;margin:10px 0;border:1px solid #31564b;border-radius:10px;background:#14201b";

      const title = document.createElement("h4");
      title.textContent = task.title;

      const description = document.createElement("p");
      description.textContent = task.description;
      description.style.color = "#aabbb0";

      const reward = document.createElement("p");
      reward.textContent = "Reward: PKR " + Number(task.reward).toFixed(2);
      reward.style.color = "#8bd9b5";


      const proof = document.createElement("textarea");
      proof.placeholder = "Describe your completed task and paste proof...";
      proof.maxLength = 3000;
      proof.style.cssText = "width:100%;min-height:75px;padding:10px;margin-top:10px;border-radius:8px;box-sizing:border-box";

      const submit = document.createElement("button");
      submit.type = "button";
      submit.textContent = "Submit Task";
      submit.style.cssText = "padding:10px 16px;margin-top:8px;border:0;border-radius:8px;background:#16a36a;color:white";
      submit.addEventListener("click", () => sgSubmitTask(task.id, proof.value, submit));

      card.append(title, description, reward, proof, submit);
      list.appendChild(card);
    }
  } catch (error) {
    console.error("Member task loading failed:", error);
    list.textContent = "Tasks could not be loaded. Please try again later.";
  }
}

async function sgLoadTasks() {
  const list = document.getElementById("sgTaskList");
  const message = document.getElementById("sgTaskMessage");
  list.textContent = "Loading tasks...";

  try {
    await sgVerifyTaskAdmin();

    const { data: tasks, error } = await SG_SUPABASE
      .from("tasks")
      .select("id,title,description,reward,status,created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    list.replaceChildren();

    if (!tasks.length) {
      list.textContent = "No tasks created yet.";
      return;
    }

    for (const task of tasks) {
      const card = document.createElement("div");
      card.style.cssText = "padding:14px;margin:10px 0;border:1px solid #31564b;border-radius:10px;background:#14201b";

      const title = document.createElement("h4");
      title.textContent = task.title;

      const description = document.createElement("p");
      description.textContent = task.description;
      description.style.color = "#aabbb0";

      const details = document.createElement("p");
      details.textContent = "Reward: PKR " + Number(task.reward).toFixed(2) + " · Status: " + task.status;

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.textContent = task.status === "active" ? "Pause Task" : "Activate Task";
      toggle.style.cssText = "padding:9px 14px;border:0;border-radius:7px;background:#16a36a;color:white";
      toggle.addEventListener("click", () => sgToggleTask(task.id, task.status));

      card.append(title, description, details, toggle);
      list.appendChild(card);
    }

  } catch (error) {
    list.textContent = "Could not load tasks: " + error.message;
    if (message) message.textContent = "Task Manager needs administrator access.";
  }
}

async function sgToggleTask(id, currentStatus) {
  const message = document.getElementById("sgTaskMessage");

  try {
    await sgVerifyTaskAdmin();

    const newStatus = currentStatus === "active" ? "paused" : "active";
    const { error } = await SG_SUPABASE
      .from("tasks")
      .update({ status: newStatus })
      .eq("id", id);

    if (error) throw error;

    message.textContent = "Task status updated.";
    await sgLoadTasks();

  } catch (error) {
    message.textContent = "Could not update task: " + error.message;
  }
}


// SG_WALLET_AND_TASK_SUBMISSIONS
async function sgCurrentUser() {
  const { data, error } = await SG_SUPABASE.auth.getSession();
  if (error) throw error;
  if (!data.session?.user) throw new Error("Please log in again.");
  return data.session.user;
}

async function sgLoadWallet() {
  const el = document.getElementById("sgWalletBalance");
  if (!el) return;

  el.textContent = "Loading...";

  try {
    const user = await sgCurrentUser();
    const { data, error } = await SG_SUPABASE
      .from("wallet_transactions")
      .select("amount")
      .eq("user_id", user.id);

    if (error) throw error;

    const total = (data || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
    el.textContent = "PKR " + total.toFixed(2);
  } catch (error) {
    console.error("Wallet loading failed:", error);
    el.textContent = "Unavailable";
  }
}

async function sgSubmitTask(taskId, proof, button) {
  if (!proof || proof.trim().length < 5) {
    alert("Please enter task details or proof (at least 5 characters).");
    return;
  }

  button.disabled = true;
  button.textContent = "Submitting...";

  try {
    const user = await sgCurrentUser();

    const { error } = await SG_SUPABASE
      .from("task_submissions")
      .insert({
        task_id: taskId,
        user_id: user.id,
        proof_text: proof.trim()
      });

    if (error) throw error;

    alert("Task submitted. It is now waiting for admin review.");
    await sgLoadMySubmissions();
    await sgLoadMemberTasks();
  } catch (error) {
    alert("Submission failed: " + error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Submit Task";
  }
}

async function sgLoadMySubmissions() {
  const list = document.getElementById("sgMySubmissions");
  if (!list) return;

  list.textContent = "Loading activity...";

  try {
    const user = await sgCurrentUser();
    const { data, error } = await SG_SUPABASE
      .from("task_submissions")
      .select("id,task_id,status,admin_note,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) throw error;

    list.replaceChildren();

    if (!data?.length) {
      list.textContent = "No task submissions yet.";
      return;
    }

    for (const item of data) {
      const row = document.createElement("p");
      row.textContent = "Task #" + item.task_id + " · " +
        item.status.toUpperCase() +
        (item.admin_note ? " · " + item.admin_note : "");
      row.style.cssText = "padding:8px;border-bottom:1px solid #31564b";
      list.appendChild(row);
    }
  } catch (error) {
    console.error("Activity loading failed:", error);
    list.textContent = "Activity unavailable: " + error.message;
  }
}

async function sgLoadSubmissions() {
  const list = document.getElementById("sgAdminSubmissionList");
  if (!list) return;

  list.textContent = "Loading pending submissions...";

  try {
    await sgVerifyTaskAdmin();

    const { data: submissions, error } = await SG_SUPABASE
      .from("task_submissions")
      .select("id,user_id,task_id,proof_text,created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    if (error) throw error;

    list.replaceChildren();

    if (!submissions?.length) {
      list.textContent = "No pending submissions.";
      return;
    }

    const userIds = [...new Set(submissions.map(x => x.user_id))];
    const taskIds = [...new Set(submissions.map(x => x.task_id))];

    const [{ data: profiles, error: profileError }, { data: tasks, error: taskError }] =
      await Promise.all([
        SG_SUPABASE.from("profiles").select("id,full_name,email").in("id", userIds),
        SG_SUPABASE.from("tasks").select("id,title").in("id", taskIds)
      ]);

    if (profileError) throw profileError;
    if (taskError) throw taskError;

    const profileMap = new Map((profiles || []).map(x => [x.id, x]));
    const taskMap = new Map((tasks || []).map(x => [String(x.id), x]));

    for (const item of submissions) {
      const profile = profileMap.get(item.user_id);
      const task = taskMap.get(String(item.task_id));

      const card = document.createElement("div");
      card.style.cssText = "padding:14px;margin:12px 0;border:1px solid #31564b;border-radius:10px;background:#14201b";

      const heading = document.createElement("h4");
      heading.textContent = task?.title || ("Task #" + item.task_id);

      const member = document.createElement("p");
      member.textContent = (profile?.full_name || "Member") +
        " · " + (profile?.email || item.user_id);

      const proof = document.createElement("p");
      proof.textContent = item.proof_text;
      proof.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;color:#c6d8cf";

      const note = document.createElement("input");
      note.placeholder = "Optional admin note";
      note.maxLength = 500;
      note.style.cssText = "width:100%;padding:10px;box-sizing:border-box;border-radius:8px";

      const approve = document.createElement("button");
      approve.type = "button";
      approve.textContent = "Approve & Credit";
      approve.style.cssText = "padding:9px 12px;margin:8px 6px 0 0;background:#16a36a;color:white;border:0;border-radius:7px";
      approve.addEventListener("click", () =>
        sgReviewSubmission(item.id, "approve", note.value, approve));

      const reject = document.createElement("button");
      reject.type = "button";
      reject.textContent = "Reject";
      reject.style.cssText = "padding:9px 12px;margin-top:8px;background:#9b3945;color:white;border:0;border-radius:7px";
      reject.addEventListener("click", () =>
        sgReviewSubmission(item.id, "reject", note.value, reject));

      card.append(heading, member, proof, note, approve, reject);
      list.appendChild(card);
    }
  } catch (error) {
    console.error("Admin review loading failed:", error);
    list.textContent = "Could not load submissions: " + error.message;
  }
}

async function sgReviewSubmission(id, decision, note, button) {
  button.disabled = true;

  try {
    await sgVerifyTaskAdmin();

    const { error } = await SG_SUPABASE.rpc("sg_review_submission", {
      p_submission_id: id,
      p_decision: decision,
      p_admin_note: note || null
    });

    if (error) throw error;

    alert(decision === "approve"
      ? "Submission approved. Wallet reward credited."
      : "Submission rejected.");

    await sgLoadSubmissions();
  } catch (error) {
    alert("Review failed: " + error.message);
    button.disabled = false;
  }
}
