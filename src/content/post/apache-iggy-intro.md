---
title: Understanding Message Streaming from First Principles, with Apache Iggy
description: Understanding Message Streaming from First Principles, with Apache Iggy
tags: []
draft: true
publishDate: 2026-12-12
---

<!-- Shape: each section = naive fix -> the new problem it creates -> next fix. Name the real concept only at the end of the section. Every figure shows something physically moving (a message, a core, a channel, bytes in a file). -->

## If message brokers didn't exist, how would you build one?

<!-- Open with the simplest thing: one thread, one socket, one append-only file. Show a producer writing, a consumer reading by offset. -->

## One file per stream isn't enough: partitions

<!-- Why split a topic into partitions? Ordering per partition, parallelism across them. -->

## More cores, and the lock problem

<!-- Two cores writing one partition need a lock. Alternative: give each partition exactly one owner core. Reveal: thread-per-core, shared-nothing. -->

## The client is on the wrong core

<!-- Shard 0 accepts, hands the socket to another shard (dup fd). A write for a partition on another shard is forwarded over a bounded channel. What if that channel is full? Reveal: IggyNamespace routing. -->

## The disk blocks the core

<!-- Readiness (epoll) vs completion (io_uring). Why Tokio's blocking pool doesn't fit. Reveal: io_uring + compio. -->

## The machine dies

<!-- Acking before the write is safe loses data. Replicate to a quorum first. Reveal: Viewstamped Replication. -->

## The file grows forever

<!-- Segments, sealing at 1 GiB, the .index file, finding an offset fast. -->

## What I didn't understand at first

<!-- Honest list of things that surprised me while reading the code. -->
