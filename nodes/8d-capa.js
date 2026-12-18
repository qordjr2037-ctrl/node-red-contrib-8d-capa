module.exports = function (RED) {
  "use strict";

  function num(v) {
    if (v === null || v === undefined || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function judge(item) {
    if (typeof item.pass === "boolean") return item.pass;
    if (typeof item.result === "string") {
      var r = item.result.trim().toLowerCase();
      if (["ok", "pass", "passed", "good", "go"].indexOf(r) >= 0) return true;
      if (["ng", "nok", "fail", "failed", "reject", "no-go", "nogo"].indexOf(r) >= 0) return false;
    }
    var v = num(item.value), lo = num(item.min), hi = num(item.max);
    if (v === null) return true;
    if (lo !== null && v < lo) return false;
    if (hi !== null && v > hi) return false;
    return true;
  }

  function deviation(item) {
    var v = num(item.value), lo = num(item.min), hi = num(item.max);
    if (v === null) return "";
    if (lo !== null && v < lo) return "below LSL by " + +(lo - v).toFixed(6) + (item.unit ? " " + item.unit : "");
    if (hi !== null && v > hi) return "above USL by " + +(v - hi).toFixed(6) + (item.unit ? " " + item.unit : "");
    return "";
  }

  function key(item) {
    return [item.line || "-", item.station || "-", item.check || item.characteristic || "-"].join("|");
  }

  function build(item, hist, cfg, now) {
    var check = item.check || item.characteristic || "inspection check";
    var where = [item.line && "line " + item.line, item.station && "station " + item.station].filter(Boolean).join(", ");
    var spec = (num(item.min) !== null ? item.min : "-") + " .. " + (num(item.max) !== null ? item.max : "-") + (item.unit ? " " + item.unit : "");
    var fails = hist.filter(function (h) { return !h.ok; });
    var priority = fails.length >= cfg.escalate ? "high" : (fails.length >= 2 ? "medium" : "low");
    var first = fails.length ? new Date(fails[0].t).toISOString() : new Date(now).toISOString();
    var id = "8D-" + new Date(now).toISOString().slice(0, 10).replace(/-/g, "") + "-" + String(Math.abs(hash(key(item) + now)) % 100000).padStart(5, "0");
    var team = cfg.team.length ? cfg.team : ["Quality lead (owner)", "Production supervisor", "Process engineer", "Operator on " + (item.station || "station")];
    var d = {
      id: id,
      priority: priority,
      status: "open",
      created: new Date(now).toISOString(),
      source: { line: item.line || null, station: item.station || null, part: item.part || null, lot: item.lot || null, sop: item.sop || null, operator: item.operator || null },
      D1_team: team,
      D2_problem: {
        what: check + " out of specification" + (item.part ? " on part " + item.part : ""),
        where: where || "not given",
        when: "first seen " + first + ", " + fails.length + " fail(s) in last " + hist.length + " check(s)",
        how_big: (num(item.value) !== null ? "measured " + item.value + (item.unit ? " " + item.unit : "") + ", spec " + spec + (deviation(item) ? ", " + deviation(item) : "") : "attribute check failed"),
        is_not: "other stations / checks with no fail in window: confirm before narrowing"
      },
      D3_containment: [
        "Stop and quarantine parts produced since the last good " + check + " check" + (item.lot ? " (lot " + item.lot + ")" : ""),
        "100% inspect quarantined parts for " + check,
        "Notify shift lead and tag suspect stock",
        item.sop ? "Re-brief operators on " + item.sop + " reaction plan" : "Apply the reaction plan in the station SOP"
      ],
      D4_root_cause: {
        five_why: ["Why did " + check + " go out of spec?", "Why?", "Why?", "Why?", "Why?"],
        ishikawa: { man: "", machine: "", method: item.sop ? "Is " + item.sop + " followed and current?" : "", material: item.lot ? "Lot " + item.lot : "", measurement: "Gauge R&R / calibration of the " + check + " gauge", environment: "" }
      },
      D5_corrective_actions: [],
      D6_implementation: { verify_with: "next " + cfg.window + " checks of " + check + " all within " + spec },
      D7_prevention: ["Update " + (item.sop || "station SOP / work instruction") + " and control plan", "Add / tighten check frequency in the inspection checklist", "Retrain affected operators and record sign-off"],
      D8_closure: { recognise_team: true, closed: null }
    };
    d.markdown = md(d);
    return d;
  }

  function hash(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; }
    return h;
  }

  function md(d) {
    var L = [];
    L.push("# " + d.id + " - 8D / CAPA (" + d.priority + ")");
    L.push("");
    L.push("**D1 Team:** " + d.D1_team.join(", "));
    L.push("");
    L.push("**D2 Problem**");
    L.push("- What: " + d.D2_problem.what);
    L.push("- Where: " + d.D2_problem.where);
    L.push("- When: " + d.D2_problem.when);
    L.push("- How big: " + d.D2_problem.how_big);
    L.push("- Is not: " + d.D2_problem.is_not);
    L.push("");
    L.push("**D3 Containment**");
    d.D3_containment.forEach(function (x) { L.push("- [ ] " + x); });
    L.push("");
    L.push("**D4 Root cause (5 Why)**");
    d.D4_root_cause.five_why.forEach(function (x, i) { L.push((i + 1) + ". " + x); });
    L.push("");
    L.push("**D5 Corrective actions:** _to fill_");
    L.push("");
    L.push("**D6 Verify:** " + d.D6_implementation.verify_with);
    L.push("");
    L.push("**D7 Prevent recurrence**");
    d.D7_prevention.forEach(function (x) { L.push("- [ ] " + x); });
    L.push("");
    L.push("**D8 Closure:** open");
    return L.join("\n");
  }

  function Capa8dNode(config) {
    RED.nodes.createNode(this, config);
    var node = this;
    var cfg = {
      window: Math.max(1, parseInt(config.window, 10) || 20),
      escalate: Math.max(1, parseInt(config.escalate, 10) || 3),
      cooldown: Math.max(0, parseInt(config.cooldown, 10) || 0) * 60000,
      team: String(config.team || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean),
      format: config.format || "both"
    };
    var ctx = node.context();
    node.status({});

    node.on("input", function (msg, send, done) {
      send = send || function () { node.send.apply(node, arguments); };
      try {
        var items = Array.isArray(msg.payload) ? msg.payload : [msg.payload];
        var hist = ctx.get("hist") || {};
        var last = ctx.get("last") || {};
        var now = Date.now();
        var reports = [], passed = [];
        var stats = ctx.get("stats") || { checks: 0, fails: 0 };
        items.forEach(function (item) {
          if (!item || typeof item !== "object") return;
          var k = key(item);
          var ok = judge(item);
          var h = (hist[k] || []).concat([{ t: now, ok: ok, v: item.value }]).slice(-cfg.window);
          hist[k] = h;
          stats.checks++;
          if (ok) { passed.push(item); return; }
          stats.fails++;
          if (cfg.cooldown && last[k] && now - last[k] < cfg.cooldown) return;
          last[k] = now;
          reports.push(build(item, h, cfg, now));
        });
        ctx.set("hist", hist);
        ctx.set("last", last);
        ctx.set("stats", stats);
        var fpy = stats.checks ? Math.round(1000 * (stats.checks - stats.fails) / stats.checks) / 10 : 100;
        node.status({ fill: reports.length ? "red" : "green", shape: "dot", text: "checks " + stats.checks + " · fails " + stats.fails + " · FPY " + fpy + "%" });
        var out1 = null, out2 = null;
        if (reports.length) {
          out1 = RED.util.cloneMessage(msg);
          var r = reports.length === 1 ? reports[0] : reports;
          if (cfg.format === "markdown") out1.payload = Array.isArray(r) ? r.map(function (x) { return x.markdown; }).join("\n\n---\n\n") : r.markdown;
          else if (cfg.format === "json") { out1.payload = JSON.parse(JSON.stringify(r)); (Array.isArray(out1.payload) ? out1.payload : [out1.payload]).forEach(function (x) { delete x.markdown; }); }
          else out1.payload = r;
          out1.topic = (Array.isArray(r) ? r[0] : r).id;
          out1.priority = (Array.isArray(r) ? r[0] : r).priority;
        }
        if (passed.length) {
          out2 = RED.util.cloneMessage(msg);
          out2.payload = Array.isArray(msg.payload) ? passed : passed[0];
          out2.fpy = fpy;
        }
        send([out1, out2]);
        if (done) done();
      } catch (e) {
        if (done) done(e); else node.error(e, msg);
      }
    });
  }

  RED.nodes.registerType("8d-capa", Capa8dNode);
};
