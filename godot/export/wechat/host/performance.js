'use strict';

function createPerformance(now, report, enabled) {
  let started = now();
  let lastFrame = null;
  let activelyRendering = true;
  let memory = { videoBytes: null, textureBytes: null };
  let drawCalls = 0;
  let vertices = 0;
  let uploads = 0;
  let supports = null;
  let totals = reset();
  let probe = null;
  let interaction = null;
  const endedInFrame = [];
  let chartDragId = 0;
  let afterRelease = null;
  let skiff = null;
  let inFrame = false;
  function reset() {
    return { renders: 0, frames: 0, cpu: 0, max: 0, peakStart: null, idle: 0, draws: 0, vertices: 0, uploads: 0,
      renderCpu: 0, activeFrames: 0, activeRenders: 0, activeCpu: 0,
      activeIntervals: 0, activeElapsed: 0, maxActiveInterval: 0, longActiveIntervals: 0 };
  }

  function attach(gl) {
    if (!enabled || supports !== null) return;
    supports = {};
    const methods = {
      drawArrays: [2], drawElements: [1], drawArraysInstanced: [2, 3],
      drawElementsInstanced: [1, 4], drawRangeElements: [3], bufferSubData: [],
    };
    for (const [name, indices] of Object.entries(methods)) {
      const original = gl[name];
      if (typeof original !== 'function') continue;
      const measured = function (...args) {
        if (indices.length) {
          drawCalls++;
          vertices += args[indices[0]] * (indices.length === 2 ? args[indices[1]] : 1);
        } else {
          uploads++;
        }
        return original.apply(this, args);
      };
      try { gl[name] = measured; } catch (_) {}
      supports[name] = gl[name] === measured;
    }
  }

  function record(target, duration, idle, active, interval) {
    target.frames++;
    target.cpu += duration;
    target.max = Math.max(target.max, duration);
    target.draws += drawCalls;
    target.vertices += vertices;
    target.uploads += uploads;
    target.idle += idle;
    if (drawCalls) {
      target.renders++;
      target.renderCpu += duration;
    }
    if (active) {
      target.activeFrames++;
      target.activeCpu += duration;
      if (drawCalls) target.activeRenders++;
    }
    // Count only consecutive active callbacks. An intentional 8 Hz idle wait,
    // startup, or return from background is not an interaction stall.
    if (interval !== null) {
      target.activeIntervals++;
      target.activeElapsed += interval;
      target.maxActiveInterval = Math.max(target.maxActiveInterval, interval);
      if (interval > 50) target.longActiveIntervals++;
    }
  }

  function measuresDraws() {
    return supports?.drawElements && supports?.drawArrays;
  }

  function summarize(target, span) {
    const seconds = Math.max(1, span) / 1000;
    const measured = measuresDraws();
    return {
      seconds, engineFps: target.frames / seconds, avgRenderFps: measured ? target.renders / seconds : null,
      maxFrameMs: target.max, avgFrameCpuMs: target.cpu / Math.max(1, target.frames),
      renderedFrames: measured ? target.renders : null,
      avgRenderCpuMs: measured ? target.renderCpu / Math.max(1, target.renders) : null,
      activeFrames: target.activeFrames, activeRenderedFrames: measured ? target.activeRenders : null,
      avgActiveCpuMs: target.activeCpu / Math.max(1, target.activeFrames),
      activeCallbackFps: target.activeElapsed ? target.activeIntervals * 1000 / target.activeElapsed : null,
      maxActiveFrameIntervalMs: target.maxActiveInterval,
      activeIntervalsOver50Ms: target.longActiveIntervals,
      avgDrawCalls: measured ? target.draws / Math.max(1, target.renders) : null,
      avgVertices: measured ? target.vertices / Math.max(1, target.renders) : null,
      bufferSubDataPerSec: supports?.bufferSubData ? target.uploads / seconds : null,
      idleRatio: Math.min(1, target.idle / Math.max(1, span)), ...memory,
    };
  }

  function startSample() {
    return { started: now(), totals: reset(), lastFrame: null, previousCpu: 0,
      peakIntervalCpuMs: null, peakIntervalWaitMs: null };
  }

  function sampleFrame(sample, at, duration, idle, active) {
    const interval = sample.lastFrame !== null ? at - sample.lastFrame : null;
    // The work inside a start-to-start gap belongs to the preceding callback.
    if (interval !== null && interval > sample.totals.maxActiveInterval) {
      sample.peakIntervalCpuMs = sample.previousCpu;
      sample.peakIntervalWaitMs = Math.max(0, interval - sample.previousCpu);
      if (sample.chart) sample.chart.peakIntervalPhase = sample.previousPhase;
    }
    if (sample.chart) {
      const chart = sample.chart;
      const lift = sample.totals.frames === 0;
      const release = sample.ended && sample.reason === 'ended';
      // In a single-callback grab/drop the two frame costs overlap.
      if (lift) {
        chart.liftFrameMs = duration;
        chart.liftDrawCalls = measuresDraws() ? drawCalls : null;
      }
      if (release) {
        chart.releaseFrameMs = duration;
        chart.releaseDrawCalls = measuresDraws() ? drawCalls : null;
      }
      if (!lift && !sample.ended) chart.moveMaxFrameMs = Math.max(chart.moveMaxFrameMs ?? 0, duration);
      sample.previousPhase = lift ? 'lift' : 'move';
    }
    record(sample.totals, duration, idle, active, interval);
    sample.lastFrame = at;
    sample.previousCpu = duration;
  }

  function frame(callback, timestamp, active) {
    if (!enabled) return callback(timestamp);
    const at = now();
    const idle = activelyRendering || lastFrame === null ? 0 : at - lastFrame;
    const interval = active && activelyRendering && lastFrame !== null ? at - lastFrame : null;
    const currentProbe = probe;
    const probeInterval = currentProbe && lastFrame >= currentProbe.started ? interval : null;
    activelyRendering = active;
    lastFrame = at;
    drawCalls = vertices = uploads = 0;
    inFrame = true;
    try { callback(timestamp); } finally { inFrame = false; }
    const duration = now() - at;
    if (duration > totals.max) totals.peakStart = at;
    record(totals, duration, idle, active, interval);
    if (currentProbe && probe === currentProbe) {
      record(probe.totals, duration, idle, active, probeInterval);
    }
    if (skiff) sampleFrame(skiff, at, duration, idle, active);
    // Observe one naturally scheduled callback, never wake the game for a probe.
    // A new drag, background transition or idle wait invalidates the pairing.
    if (afterRelease) {
      const previous = afterRelease;
      afterRelease = null;
      report('chart_after_release', { dragId: previous.dragId, level: previous.level,
        waitMs: Math.max(0, at - previous.endedAt), frameMs: duration,
        drawCalls: measuresDraws() ? drawCalls : null, vertices: measuresDraws() ? vertices : null });
    }
    // A release and the next lift may share a Godot callback. Account for
    // both, but do not label the second drag as the first drag's follow-up.
    if (endedInFrame.length) {
      for (let i = 0; i < endedInFrame.length; i++) {
        const completed = endedInFrame[i];
        sampleFrame(completed, at, duration, idle, active);
        finishInteraction(completed, at + duration, i === endedInFrame.length - 1 && !interaction);
      }
      endedInFrame.length = 0;
    }
    if (interaction) sampleFrame(interaction, at, duration, idle, active);
    if (at - started < 5000) return;
    // Offset from report time works across both the performance and wall clocks.
    report('perf_window', { ...summarize(totals, at - started),
      maxFrameAgeMs: totals.peakStart === null ? null : now() - totals.peakStart });
    started = at;
    totals = reset();
  }

  function finishInteraction(completed, endedAt, follow) {
    if (follow && completed.chart && completed.reason === 'ended') {
      afterRelease = { dragId: completed.chart.dragId, level: completed.level, endedAt };
    }
    report(completed.source + '_perf', { name: completed.name, level: completed.level,
      peakIntervalCpuMs: completed.peakIntervalCpuMs, peakIntervalWaitMs: completed.peakIntervalWaitMs,
      reason: completed.reason, ...completed.chart, ...summarize(completed.totals, endedAt - completed.started) });
  }

  return {
    attach, frame,
    markIdle() { activelyRendering = false; afterRelease = null; },
    skiff(visible, reason = 'hidden') {
      if (!enabled || !!skiff === !!visible) return;
      if (visible) {
        skiff = startSample();
        return;
      }
      const trip = skiff;
      skiff = null;
      if (!trip.totals.frames) return;
      // Include paced 30 Hz callbacks. The global active counters are 60 Hz only.
      const stats = summarize(trip.totals, now() - trip.started);
      report('home_skiff_perf', { reason, seconds: stats.seconds, frames: trip.totals.frames,
        renderedFrames: stats.renderedFrames, activeFrames: stats.activeFrames, callbackFps: stats.activeCallbackFps,
        intervalsOver50Ms: stats.activeIntervalsOver50Ms, maxIntervalMs: stats.maxActiveFrameIntervalMs,
        peakIntervalCpuMs: trip.peakIntervalCpuMs, peakIntervalWaitMs: trip.peakIntervalWaitMs,
        maxFrameMs: stats.maxFrameMs, avgFrameCpuMs: stats.avgFrameCpuMs });
    },
    interaction({ phase, name, level, reason = 'ended', lift, release }, source) {
      if (!enabled || name !== 'drag') return;
      if (reason === 'background') afterRelease = null;
      if (phase === 'start') {
        afterRelease = null;
        if (interaction) return;
        interaction = { name, level, source: source || 'packing_interaction', ...startSample(), ended: false };
        if (source === 'chart_interaction') {
          // A touch can arrive between callbacks. The first sampled frame
          // then paints the lift but does not include its input handler.
          interaction.chart = { dragId: ++chartDragId, liftInFrame: inFrame, liftFrameMs: null, moveMaxFrameMs: null,
            releaseFrameMs: null, peakIntervalPhase: null };
        }
      } else if (phase === 'end' && interaction && (!source || source === interaction.source)) {
        if (interaction.chart) {
          interaction.chart.lift = lift;
          interaction.chart.release = release;
        }
        interaction.reason = reason;
        interaction.ended = true;
        // Godot may release/cancel while processing this very callback. Include
        // that frame (and its save) before emitting the one bounded summary.
        const completed = interaction;
        interaction = null;
        if (inFrame) endedInFrame.push(completed);
        else finishInteraction(completed, now(), true);
      }
    },
    startProbe(name) { probe = { name, started: now(), totals: reset() }; },
    endProbe(name) {
      if (probe?.name !== name) return;
      const completed = probe;
      probe = null;
      report('qa_perf_result', { name, ...summarize(completed.totals, now() - completed.started) });
    },
    setMemory(videoBytes, textureBytes) { memory = { videoBytes, textureBytes }; },
    resetWindow() {
      afterRelease = null;
      started = now();
      lastFrame = null;
      totals = reset();
      activelyRendering = true;
    },
  };
}

module.exports = { createPerformance };
