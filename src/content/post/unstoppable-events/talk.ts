import type { ImageMetadata } from "astro";

export type TalkStep = {
	slide: ImageMetadata;
	slideNumber: number;
	title: string;
	timestamp: string;
	seconds: number;
	paragraphs: string[];
};

const slideModules = import.meta.glob<{ default: ImageMetadata }>("./slides-dark/slide-*.png", {
	eager: true,
});

function slide(number: number): ImageMetadata {
	const path = `./slides-dark/slide-${String(number).padStart(2, "0")}.png`;
	const image = slideModules[path]?.default;

	if (!image) {
		throw new Error(`Missing talk slide: ${path}`);
	}

	return image;
}

function step(
	slideNumber: number,
	title: string,
	timestamp: string,
	seconds: number,
	paragraphs: string[],
): TalkStep {
	return {
		slide: slide(slideNumber),
		slideNumber,
		title,
		timestamp,
		seconds,
		paragraphs,
	};
}

export const foundations: TalkStep[] = [
	step(3, "The many meanings of event-driven", "01:18", 78, [
		"When you hear the phrase event-driven system, the answer depends on whom you ask. Martin Fowler identifies several patterns. In event notification, a producer announces that something happened and the rest of the system reacts. In event-carried state transfer, the event carries the information the receiver needs to react.",
		"Carrying state reduces the receiver's need to query another source of truth. It also sends more data over the wire and creates copies whose consistency must be managed.",
		"With event sourcing, every state change is recorded as an event in a durable log. You can rebuild the state from that history. CQRS separates commands that update state from queries that read it.",
		"A system may use one of these patterns or combine several of them. For this talk, the important point is that the label event-driven covers multiple architectural choices.",
	]),
	step(5, "Let us book some tickets", "03:37", 217, [
		"Consider the canonical example of booking a ticket. On the surface, it looks straightforward: reserve a seat, make a payment, receive a confirmation, and you are done.",
	]),
	step(6, "Reservation is already a distributed problem", "03:53", 233, [
		"Even the first step raises hard questions. How do you deal with contention, retries, duplicate delivery, and stale reads? What happens when two users request the same seat, or when a reservation expires before its payment arrives?",
	]),
	step(7, "The reliability questions", "04:26", 266, [
		"These are systemic problems. Any system that scales will encounter load, retries, crashes, ordering issues, and duplicates. We will return to these questions after looking at the machinery that can answer them.",
	]),
	step(8, "The anatomy of the system", "05:10", 310, [
		"Something happens, such as a user clicking Book now. A producer turns that state change into an event. The event is stored in a message broker or durable log. Consumers read from the log, react, and persist durable state of their own.",
	]),
];

export const producing: TalkStep[] = [
	step(9, "Start with the event", "05:56", 356, [
		"We have described the system from the outside. To express it in Rust, we start by defining the event that will travel through it.",
	]),
	step(10, "A Rust event type", "06:09", 369, [
		"For the booking example, an enum gives us a simple model. A reservation request carries a booking ID, seat ID, and user ID. A payment event carries the booking it belongs to. The details are illustrative; the essential part is a typed description of what happened.",
	]),
	step(11, "A shared wire schema", "06:47", 407, [
		"A real system needs a schema that every client can understand. Protocol Buffers express that schema in a .proto file, and Prost can generate Rust types from it. Producers and consumers in different languages can then share the same event contract.",
	]),
	step(12, "Move into the producer", "07:40", 460, [
		"Once the event is defined, we can follow it through the producer. The producer chooses a destination, groups work, and eventually sends a batch to the broker.",
	]),
	step(13, "What a producer holds", "07:48", 468, [
		"Our conceptual producer holds a topic, a partitioner, a set of partition buffers, and a broker client. Its public surface can still be a small async send method. Most of the reliability work sits behind that small method.",
	]),
	step(14, "Topics group related events", "07:55", 475, [
		"A topic is a named collection of related events. All bookings might share one topic. Production brokers attach much more metadata, but this simpler definition is enough to reason about how events move through the system.",
	]),
	step(15, "Why partition", "09:11", 551, [
		"One large lane limits how much work can move at once. Partitions split a topic into several lanes so producers and consumers can work in parallel. The destination stays the same while traffic is distributed across routes.",
	]),
	step(16, "Choosing a partition", "09:59", 599, [
		"The routing rule must be deterministic. A simple version hashes a key and takes the result modulo the number of partitions. Events with the same key reach the same lane, which gives us a useful scope for ordering.",
	]),
	step(17, "Batch events in memory", "11:08", 668, [
		"A producer usually avoids a network write for every event. It accumulates events in memory, grouped by partition, until a batch is ready to flush. Conceptually, this can look like a map from partition ID to a batch with a creation time and other metadata.",
	]),
	step(18, "Choose the lane", "12:18", 738, [
		"When send receives an event, it first asks the partitioner which lane should receive that event for this topic.",
	]),
	step(20, "Append, then flush by policy", "12:47", 767, [
		"With the partition known, the producer appends the event to that partition's in-memory batch. A policy decides when the batch contains enough work for a network write. It may use an event count, a byte limit, a time limit, or a combination. At that point the producer flushes the batch to the broker.",
	]),
	step(21, "When buffers fill", "13:35", 815, [
		"Under a sudden spike, producers can run out of buffer capacity. Backpressure is the signal that the downstream path has no room. The producer can wait for capacity, wait with a deadline, or return an error immediately.",
	]),
	step(22, "Load becomes an explicit trade-off", "15:04", 904, [
		"Backpressure turns excess load into latency, loss, or a crash. You choose which outcome the system is designed to absorb. Without an explicit choice, overload will choose an outcome for you.",
	]),
	step(23, "Apply the policy before buffering", "15:24", 924, [
		"The send path checks capacity before it mutates the buffer. In block mode it waits. With a timeout it waits within a bound. In fail-immediately mode it returns a full-buffer error and leaves the caller to decide what follows.",
	]),
	step(24, "Send to the broker", "15:41", 941, [
		"The final step is small at the call site: construct the event and await producer.send. The partitioning, buffering, batching, and backpressure policy explain how that small call can move the event reliably toward the broker.",
	]),
];

export const consuming: TalkStep[] = [
	step(25, "The message broker", "16:08", 968, [
		"The broker is where an event leaves the producer's local memory and becomes part of the system's durable state.",
	]),
	step(26, "A database for message streams", "16:19", 979, [
		"Martin Kleppmann describes a message broker as a kind of database optimized for handling message streams. Producers write messages to it, and consumers receive them by reading from it.",
	]),
	step(27, "Three hard problems in one coat", "16:42", 1002, [
		"A broker has to make events durable, ordered, and replayable. Each is a distributed-systems problem in its own right. Together, they are too much to unpack fully in a thirty-minute talk.",
	]),
	step(28, "Follow the event to a consumer", "17:22", 1042, [
		"Assume the broker now holds a log of events. A consumer reads or polls that log and turns each event into some durable effect.",
	]),
	step(29, "Consumers are streams", "17:43", 1063, [
		"In Rust, a consumer can implement Stream. Its item is an event or an error, and callers can await each event with next. This model matches a log that produces values over time.",
	]),
	step(30, "A stream yields many values later", "17:58", 1078, [
		"A Future yields one value later. A Stream yields multiple values later. Its poll_next method reports the next item, a pending state, or the end of the stream.",
	]),
	step(31, "A future is a value in progress", "18:17", 1097, [
		"A future represents one computation whose output may still be in progress. The poll interface asks whether that output is available yet.",
	]),
	step(32, "Poll answers ready or pending", "18:35", 1115, [
		"Polling returns Ready with a value when the computation has finished. Pending means the runtime should come back later.",
	]),
	step(33, "The pending path", "18:54", 1134, [
		"An async runtime such as Tokio polls the future. If the future cannot make progress yet, it returns Pending and yields control.",
	]),
	step(34, "The ready path", "19:00", 1140, [
		"When progress has completed, the next poll returns Ready with the value. The runtime can resume the task that was waiting for it.",
	]),
	step(35, "An iterator yields values now", "19:08", 1148, [
		"An iterator is the synchronous half of the idea. Calling next advances through a collection and returns Some item or None when the collection is exhausted.",
	]),
	step(36, "A stream is an async iterator", "19:45", 1185, [
		"A stream combines these shapes. It advances through many values, and each value may be ready now or later. That makes event consumption fit naturally into Rust's async model.",
	]),
	step(37, "Consume one event at a time", "20:20", 1220, [
		"The consumer loop becomes direct: await the next event, handle it, and continue. Modeling the source as a Stream lets the code use a familiar Rust abstraction while events arrive over time.",
	]),
	step(38, "Turn an event into an effect", "20:42", 1242, [
		"A typical handler decodes the payload, persists the booking, records metrics, and commits the event's offset. The ordering of those operations determines the failures the system must survive.",
	]),
	step(39, "Offsets are watermarks", "20:57", 1257, [
		"An offset is more than a position in the log. It is a watermark that records how far processing has progressed. Committing an offset says that work up to this point has been handled.",
	]),
	step(40, "Progress through the log", "21:13", 1273, [
		"Imagine handling event zero at T0, event one at T1, and event two at T2. The committed watermark tells recovery where completed progress ends and where replay should begin.",
	]),
	step(41, "At-least-once delivery", "21:44", 1304, [
		"Watermarks enable at-least-once delivery. After a crash, the consumer resumes from the last committed point. Events beyond that point may be delivered again so the system can recover without silently skipping work.",
	]),
	step(42, "The gap between effect and commit", "22:06", 1326, [
		"A dangerous gap exists after the database write and before the offset commit. If the process crashes there, the effect may already exist while the broker still considers the event unprocessed. Recovery will deliver it again.",
	]),
	step(43, "Recovery means replay", "22:24", 1344, [
		"Recovery finds the last committed offset and starts the stream from the next position. The consumer replays events through the same handler until it catches up with the log.",
	]),
	step(44, "Return to the reliability questions", "22:41", 1361, [
		"Under load, backpressure slows producers when downstream work falls behind. After retries or crashes, the same work may run again, so handlers need to be idempotent. Replay restores progress from a committed watermark. Ordering is kept within a useful scope, such as one partition or booking key.",
	]),
	step(45, "Thank you", "27:43", 1663, [
		"That is the talk. You can find me on GitHub, LinkedIn, and X as @shrirambalaji.",
	]),
];
