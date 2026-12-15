import { Buffer } from "node:buffer";
import { connect, isIP } from "node:net";
import packet from "dns-packet";
import ipaddr from "ipaddr.js";

export function publicIP(address) {
  if (!isIP(address) || address.includes("%")) return false;
  const ip = ipaddr.parse(address);
  return (
    ip.range() === "unicast" &&
    (ip.kind() === "ipv4" || ip.match(ipaddr.parse("2000::"), 3))
  );
}

export function readAnswer(data, id, host, type) {
  const answer = packet.decode(data);
  const [question] = answer.questions;
  if (
    answer.type !== "response" ||
    answer.id !== id ||
    answer.flag_tc ||
    answer.questions.length !== 1 ||
    question.name.toLowerCase() !== host ||
    question.type !== type ||
    !["NOERROR", "NXDOMAIN"].includes(answer.rcode)
  )
    throw new Error("Invalid DNS response");
  return answer.answers
    .filter((record) => record.type === type)
    .map((record) => ({ type, address: record.data, ttl: record.ttl }));
}

export async function queryDNS(address, host, type, signal) {
  if (!publicIP(address)) throw new Error("Public nameserver required");
  signal.throwIfAborted();
  const id = crypto.getRandomValues(new Uint16Array(1))[0];
  const query = packet.streamEncode({
    type: "query",
    id,
    flags: packet.RECURSION_DESIRED,
    questions: [{ name: host, type }],
  });
  const socket = connect({ host: address, port: 53 });
  const abort = () => socket.destroy();
  signal.addEventListener("abort", abort, { once: true });
  try {
    socket.write(query);
    const frame = Buffer.alloc(65537);
    let used = 0;
    for await (const chunk of socket) {
      used += chunk.copy(frame, used);
      if (used < 2) continue;
      const end = 2 + frame.readUInt16BE(0);
      if (used >= end)
        return readAnswer(frame.subarray(2, end), id, host, type);
    }
    throw new Error("Incomplete DNS response");
  } finally {
    signal.removeEventListener("abort", abort);
    socket.destroy();
  }
}
